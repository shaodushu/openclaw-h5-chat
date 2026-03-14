/**
 * Message Bridge
 * Core module that bridges messages between H5 WebSocket clients and OpenClaw Gateway
 * Handles message transformation, event forwarding, and streaming responses
 */

import type { OpenClawPluginApi } from "openclaw/plugin-sdk";
import type { H5ChatConfig } from "./config.js";
import type { SessionManager } from "./session-manager.js";
import {
  type ChatMessage,
  type ChatEventPayload,
  type AgentEventPayload,
  type ContentBlock,
  type ToolStartData,
  type ToolUpdateData,
  type ToolResultData,
  type AssistantData,
  type LifecycleData,
} from "./types.js";

export interface MessageBridge {
  handleMessage(sessionId: string, method: string, params: unknown): Promise<unknown>;
  forwardChatEvent(sessionKey: string, event: ChatEventPayload): void;
  forwardAgentEvent(sessionKey: string, event: AgentEventPayload): void;
  destroy(): void;
}

export interface MessageBridgeOptions {
  config: H5ChatConfig;
  sessionManager: SessionManager;
  api: OpenClawPluginApi;
  log?: (message: string) => void;
}

export function createMessageBridge(options: MessageBridgeOptions): MessageBridge {
  const { config, sessionManager, api, log } = options;
  
  const logger = {
    info: (msg: string) => log?.(`[message-bridge] ${msg}`),
    error: (msg: string) => log?.(`[message-bridge] ERROR: ${msg}`),
  };

  // Track active message runs for abort functionality
  const activeRuns = new Map<string, AbortController>();

  return {
    async handleMessage(sessionId: string, method: string, params: unknown): Promise<unknown> {
      logger.info(`>>> handleMessage called: sessionId=${sessionId}, method=${method}, params=${JSON.stringify(params)}`);
      
      const session = sessionManager.getSession(sessionId);
      if (!session || !session.authenticated) {
        logger.error(`Session not authenticated: sessionId=${sessionId}, authenticated=${session?.authenticated}`);
        throw new Error("Session not authenticated");
      }

      logger.info(`Handling ${method} for session ${sessionId}, sessionKey=${session.sessionKey}`);

      switch (method) {
        case "h5.message.send":
          return handleSendMessage(sessionId, session.sessionKey, params);
        
        case "h5.message.abort":
          return handleAbortMessage(sessionId, params);
        
        case "h5.message.history":
          return handleGetHistory(sessionId, session.sessionKey, params);
        
        case "ping":
          return { timestamp: Date.now() };
        
        default:
          throw new Error(`Unknown method: ${method}`);
      }
    },

    forwardChatEvent(sessionKey: string, event: ChatEventPayload): void {
      // Convert ChatEventPayload to WebSocket event frame
      const frame = {
        type: "event" as const,
        event: "chat",
        payload: event,
      };

      sessionManager.sendToSessionKey(sessionKey, frame);
    },

    forwardAgentEvent(sessionKey: string, event: AgentEventPayload): void {
      // Convert AgentEventPayload to WebSocket event frame
      const frame = {
        type: "event" as const,
        event: "agent",
        payload: event,
      };

      sessionManager.sendToSessionKey(sessionKey, frame);
    },

    destroy(): void {
      // Abort all active runs
      for (const [runId, controller] of activeRuns.entries()) {
        controller.abort();
        activeRuns.delete(runId);
      }
    },
  };

  // Handle send message request
  async function handleSendMessage(
    sessionId: string,
    sessionKey: string,
    params: unknown
  ): Promise<unknown> {
    logger.info(`>>> handleSendMessage called: sessionId=${sessionId}, sessionKey=${sessionKey}, params=${JSON.stringify(params)}`);
    
    const { message, idempotencyKey, attachments } = params as {
      message: string;
      idempotencyKey?: string;
      attachments?: Array<{ type: string; mimeType: string; data: string; fileName: string }>;
    };

    // Create abort controller for this run
    const abortController = new AbortController();
    const runId = idempotencyKey || `run_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    activeRuns.set(runId, abortController);

    try {
      // Build content blocks
      const contentBlocks: ContentBlock[] = [];
      
      // Add text message
      if (message) {
        contentBlocks.push({ type: "text", text: message });
      }

      // Add attachments
      if (attachments && attachments.length > 0) {
        for (const att of attachments) {
          if (att.type === "image") {
            contentBlocks.push({
              type: "image",
              source: {
                type: att.data.startsWith("http") ? "url" : "base64",
                media_type: att.mimeType,
                data: att.data.startsWith("http") ? undefined : att.data,
                url: att.data.startsWith("http") ? att.data : undefined,
              },
            });
          } else if (att.type === "audio") {
            contentBlocks.push({
              type: "audio",
              source: {
                type: att.data.startsWith("http") ? "url" : "base64",
                format: att.mimeType,
                data: att.data.startsWith("http") ? undefined : att.data,
                url: att.data.startsWith("http") ? att.data : undefined,
              },
            });
          } else if (att.type === "video") {
            contentBlocks.push({
              type: "video",
              source: {
                type: att.data.startsWith("http") ? "url" : "base64",
                format: att.mimeType,
                data: att.data.startsWith("http") ? undefined : att.data,
                url: att.data.startsWith("http") ? att.data : undefined,
              },
            });
          } else {
            contentBlocks.push({
              type: "file",
              fileName: att.fileName,
              mimeType: att.mimeType,
              url: att.data.startsWith("http") ? att.data : undefined,
            });
          }
        }
      }

      // Send message to agent via runtime.subagent.run
      // This is an INBOUND message (from user to agent)
      
      const runtime = api.runtime;
      const channelId = "h5-chat";
      
      // Extract user key from sessionKey (format: {channel}:user:{userKey})
      // This is used to build a proper agent session key that includes user info
      const sessionKeyParts = sessionKey.split(":");
      const userKey = sessionKeyParts.length >= 3 
        ? sessionKeyParts.slice(2).join(":")  // Get everything after "{channel}:user:"
        : "main";
      
      // Build the agent session key using OpenClaw's built-in method
      // This ensures proper session key format for the routing system
      // Include peer info so cron can infer the delivery channel
      const chatSessionKey = runtime.channel.routing.buildAgentSessionKey({
        channel: channelId,
        agentId: "main",
        accountId: "default",
        peer: {
          kind: "direct",
          id: userKey,
        },
      });
      
      logger.info(`Running agent with sessionKey=${chatSessionKey}, runId=${runId}, message="${message}"`);
      
      // Use runtime.subagent.run to send the message to the agent
      // Set deliver to false and manually forward the response via WebSocket
      // This avoids the "Channel is required" error when multiple channels are configured
      const agentResult = await runtime.subagent.run({
        sessionKey: chatSessionKey,
        message: message || "",
        idempotencyKey: runId,
        deliver: false,
      });

      logger.info(`Agent run started, runId=${agentResult.runId}, waiting for response...`);

      // Set up event listener for streaming output
      // We collect deltas and send them to the client in real-time
      const assistantDeltas: string[] = [];
      
      const removeEventListener = runtime.events.onAgentEvent((evt) => {
        // Only listen to events for this specific run
        if (evt.runId !== agentResult.runId) {
          return;
        }
        
        // Handle assistant stream events (streaming text)
        if (evt.stream === "assistant" && evt.data) {
          const data = evt.data as Record<string, unknown>;
          const delta = data.delta as string | undefined;
          const text = data.text as string | undefined;
          
          if (delta) {
            assistantDeltas.push(delta);
            // Send delta to client immediately (streaming)
            const chatEvent: ChatEventPayload = {
              runId,
              sessionKey,
              seq: evt.seq,
              state: "delta",
              message: {
                role: "assistant",
                content: [{ type: "text", text: delta }],
                runId,
              },
            };
            sessionManager.sendToSessionKey(sessionKey, {
              type: "event",
              event: "chat",
              payload: chatEvent,
            });
          } else if (text) {
            // This might be the final complete text
            logger.info(`Agent stream complete text: "${text.substring(0, 50)}..."`);
          }
        }
        
        // Handle lifecycle events (end, error)
        if (evt.stream === "lifecycle") {
          const phase = (evt.data as Record<string, unknown>).phase as string | undefined;
          logger.info(`Agent lifecycle event: ${phase}`);
        }
        
        // Handle tool events
        if (evt.stream === "tool") {
          logger.info(`Agent tool event: ${JSON.stringify(evt.data).substring(0, 100)}...`);
        }
        
        // Handle error events
        if (evt.stream === "error") {
          logger.error(`Agent error event: ${JSON.stringify(evt.data)}`);
        }
      });

      // Wait for the agent to complete
      // Use a longer timeout since agent may call external services (like Home Assistant)
      const waitResult = await runtime.subagent.waitForRun({
        runId: agentResult.runId,
        timeoutMs: 300000, // 5 minute timeout
      });

      // Remove the event listener
      removeEventListener();

      // Even if there's a timeout, try to get the response - agent may still produce output
      // Get the session messages to find the agent's response
      const sessionMessages = await runtime.subagent.getSessionMessages({
        sessionKey: chatSessionKey,
        limit: 10,
      });

      if (waitResult.status === "error") {
        logger.info(`Agent reported error: ${waitResult.error}, but still checking for output...`);
      }

      if (waitResult.status === "timeout") {
        logger.info("Agent response timeout, but attempting to retrieve partial output...");
      }

      logger.info(`Agent completed or partial output retrieved`);

      // Find the last assistant message
      const messages = sessionMessages.messages as Array<{
        role: string;
        content?: Array<{ type: string; text?: string }>;
      }>;
      const lastAssistantMessage = [...messages].reverse().find(m => m.role === "assistant");
      const responseText = lastAssistantMessage?.content?.[0]?.text || "";
      
      logger.info(`Received response from agent: "${responseText.substring(0, 100)}..."`);

      // If we already sent deltas, only send the final state; otherwise send the full response
      const hasStreamedDeltas = assistantDeltas.length > 0;
      
      // Send the final response state to the client
      const finalState = hasStreamedDeltas ? "final" : "delta";
      const finalText = responseText || assistantDeltas.join("");
      
      const chatEvent: ChatEventPayload = {
        runId,
        sessionKey,
        seq: Date.now(),
        state: finalState,
        message: {
          role: "assistant",
          content: [{ type: "text", text: finalText }],
          runId,
        },
      };

      sessionManager.sendToSessionKey(sessionKey, {
        type: "event",
        event: "chat",
        payload: chatEvent,
      });

      // Send final event with the response text
      const finalEvent: ChatEventPayload = {
        runId,
        sessionKey,
        seq: Date.now(),
        state: "final",
        message: {
          role: "assistant",
          content: [{ type: "text", text: responseText }],
          runId,
        },
      };

      sessionManager.sendToSessionKey(sessionKey, {
        type: "event",
        event: "chat",
        payload: finalEvent,
      });

      // Send lifecycle completed event
      const completedEvent: AgentEventPayload = {
        runId,
        seq: Date.now(),
        stream: "lifecycle",
        ts: Date.now(),
        data: {
          phase: "completed",
        } as LifecycleData,
        sessionKey,
      };

      sessionManager.sendToSessionKey(sessionKey, {
        type: "event",
        event: "agent",
        payload: completedEvent,
      });

      return { runId, status: "completed" };
    } catch (error) {
      logger.error(`Message handling error: ${error}`);
      
      // Send error event
      const errorEvent: ChatEventPayload = {
        runId,
        sessionKey,
        seq: Date.now(),
        state: "error",
        errorMessage: error instanceof Error ? error.message : String(error),
      };

      sessionManager.sendToSessionKey(sessionKey, {
        type: "event",
        event: "chat",
        payload: errorEvent,
      });

      throw error;
    } finally {
      activeRuns.delete(runId);
    }
  }

  // Handle abort message request
  async function handleAbortMessage(sessionId: string, params: unknown): Promise<unknown> {
    const { runId } = params as { runId: string };
    
    const controller = activeRuns.get(runId);
    if (!controller) {
      return { aborted: false, reason: "Run not found or already completed" };
    }

    controller.abort();
    activeRuns.delete(runId);

    logger.info(`Aborted run ${runId}`);

    return { aborted: true, runId };
  }

  // Handle get history request
  async function handleGetHistory(
    sessionId: string,
    sessionKey: string,
    params: unknown
  ): Promise<unknown> {
    const { before, limit = 50 } = params as { before?: string; limit?: number };

    logger.info(`Getting history for sessionKey=${sessionKey}, before=${before}, limit=${limit}`);

    // TODO: Implement history retrieval from OpenClaw's session store
    // For now, return empty history
    return {
      messages: [] as ChatMessage[],
      hasMore: false,
    };
  }
}

// Helper to forward tool events
export function forwardToolEvent(
  sessionManager: SessionManager,
  sessionKey: string,
  runId: string,
  phase: "start" | "update" | "result",
  toolCallId: string,
  name: string,
  data: unknown
): void {
  const event: AgentEventPayload = {
    runId,
    seq: Date.now(),
    stream: "tool",
    ts: Date.now(),
    data: {
      phase,
      name,
      toolCallId,
      ...(phase === "start" && { args: data }),
      ...(phase === "update" && { partialResult: data }),
      ...(phase === "result" && { result: data }),
    } as ToolStartData | ToolUpdateData | ToolResultData,
    sessionKey,
  };

  sessionManager.sendToSessionKey(sessionKey, {
    type: "event",
    event: "agent",
    payload: event,
  });
}

// Helper to forward tool events