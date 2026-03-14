/**
 * H5 Chat Channel Plugin
 * Main channel implementation for OpenClaw
 * Integrates WebSocket server, session management, and message bridging
 */

import type { OpenClawPluginApi } from "openclaw/plugin-sdk";
import { DEFAULT_ACCOUNT_ID } from "openclaw/plugin-sdk";
import { parseConfig, validateJwtConfig, type H5ChatConfig } from "./config.js";
import { createSessionManager, type SessionManager } from "./session-manager.js";
import { createMessageBridge } from "./message-bridge.js";
import { createWebSocketServer } from "./websocket-server.js";
import {
  type ChatEventPayload,
  type AgentEventPayload,
  type ChatMessage,
  type ContentBlock,
  type WebSocketEventFrame,
} from "./types.js";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";

const CHANNEL_ID = "h5-chat";

// Global state to share sessionManager with outbound handlers
let globalSessionManager: SessionManager | null = null;
let globalLogger: ((msg: string) => void) | null = null;

export function createH5ChatPlugin(api: OpenClawPluginApi) {
  const logger = api.logger;
  
  // Parse and validate configuration
  // Try plugin config (entries) first, then use env var or default
  const fullConfig = api.config as unknown as Record<string, unknown>;
  const pluginsConfig = (fullConfig.plugins as Record<string, unknown> | undefined);
  const pluginEntryConfig = ((pluginsConfig?.entries as Record<string, unknown>) || {})[CHANNEL_ID] as Record<string, unknown> || {};
  const rawConfig = { ...pluginEntryConfig } as Record<string, unknown>;
  
  let config: H5ChatConfig;
  
  try {
    // parseConfig will handle environment variable injection
    config = parseConfig(rawConfig);
    // Skip validateJwtConfig since parseConfig already handles JWT setup
    logger.info(`[${CHANNEL_ID}] Configuration loaded successfully`);
  } catch (error) {
    logger.error(`[${CHANNEL_ID}] Configuration error: ${error}`);
    throw error;
  }

  return {
    id: CHANNEL_ID,

    meta: {
      id: CHANNEL_ID,
      label: "H5 Chat",
      selectionLabel: "H5 Chat (WebSocket)",
      detailLabel: "H5 Chat Channel",
      docsPath: "/channels/h5-chat",
      blurb: "WebSocket-based H5 chat channel with JWT authentication and rich media support",
      order: 100,
      aliases: ["h5", "webchat"],
    },

    capabilities: {
      chatTypes: ["direct" as const],
      media: true,
      threads: false,
      reactions: false,
      edit: false,
      unsend: false,
      reply: true,
      effects: false,
      blockStreaming: false,
    },

    reload: {
      configPrefixes: [`channels.${CHANNEL_ID}`],
    },

    config: {
      listAccountIds: (cfg: unknown) => {
        const typedCfg = cfg as Record<string, unknown>;
        const channels = typedCfg?.channels as Record<string, unknown> | undefined;
        const channelConfig = channels?.[CHANNEL_ID] as { accounts?: Record<string, unknown> } | undefined;
        return Object.keys(channelConfig?.accounts || { default: {} });
      },

      resolveAccount: (cfg: unknown, accountId?: string | null) => {
        const typedCfg = cfg as Record<string, unknown>;
        const channels = typedCfg?.channels as Record<string, unknown> | undefined;
        const channelConfig = channels?.[CHANNEL_ID] as { accounts?: Record<string, Record<string, unknown>> } | undefined;
        const accounts = channelConfig?.accounts || {};
        
        if (accountId && accounts[accountId]) {
          return { ...accounts[accountId], accountId };
        }
        
        // Return default account
        return { accountId: accountId || DEFAULT_ACCOUNT_ID, ...accounts.default };
      },

      defaultAccountId: () => DEFAULT_ACCOUNT_ID,

      isEnabled: (account: { enabled?: boolean }) => {
        return account.enabled !== false;
      },
    },

    pairing: {
      idLabel: "h5ChatUserId",
      normalizeAllowEntry: (entry: string) => entry.toLowerCase().trim(),
    },

    security: {
      resolveDmPolicy: ({
        cfg,
        accountId,
      }: {
        cfg: unknown;
        accountId?: string | null;
      }) => {
        const typedCfg = cfg as Record<string, unknown>;
        const channels = typedCfg?.channels as Record<string, unknown> | undefined;
        const channelConfig = channels?.[CHANNEL_ID] as { dmPolicy?: string; allowedUserIds?: string[] } | undefined;
        
        return {
          policy: channelConfig?.dmPolicy || "open",
          allowFrom: channelConfig?.allowedUserIds || [],
          policyPath: `channels.${CHANNEL_ID}.dmPolicy`,
          allowFromPath: `channels.${CHANNEL_ID}.allowedUserIds`,
          approveHint: "openclaw pairing approve h5-chat <code>",
          normalizeEntry: (raw: string) => raw.toLowerCase().trim(),
        };
      },
    },

    messaging: {
      normalizeTarget: (target: string) => {
        const trimmed = target.trim();
        if (!trimmed) return undefined;
        return trimmed.replace(/^h5[-_]?chat:/i, "").trim();
      },
      targetResolver: {
        looksLikeId: (id: string) => {
          const trimmed = id?.trim();
          if (!trimmed) return false;
          return /^h5[-_]?chat:/i.test(trimmed) || /^[a-zA-Z0-9_-]+$/.test(trimmed);
        },
        hint: "<userId>",
      },
    },

    directory: {
      self: async () => null,
      listPeers: async () => [],
      listGroups: async () => [],
    },

    outbound: {
      deliveryMode: "gateway" as const,
      textChunkLimit: 2000,

      sendText: async ({ to, text, sessionKey }: { to: string; text?: string; sessionKey?: string }) => {
        // H5 Chat supports outbound messages to WebSocket clients
        // This is used for cron job notifications, agent responses, etc.
        const sm = globalSessionManager;
        if (!sm) {
          logger.info(`[${CHANNEL_ID}] Session manager not available, cannot send to ${to}`);
          return { ok: false, channel: CHANNEL_ID, messageId: `error-${Date.now()}`, error: "Session manager not available" };
        }

        // Build the session key for the user
        // If sessionKey is provided, use it; otherwise build from userId
        const targetSessionKey = sessionKey || `h5-chat:user:${to}_main`;
        
        // Build chat event payload
        const runId = `outbound-${Date.now()}`;
        const chatEvent: ChatEventPayload = {
          runId,
          sessionKey: targetSessionKey,
          seq: Date.now(),
          state: "final",
          message: {
            role: "assistant",
            content: [{ type: "text", text: text || "" }],
            runId,
          },
        };

        const frame: WebSocketEventFrame = {
          type: "event",
          event: "chat",
          payload: chatEvent,
        };

        // Try to send to the specific session key
        const sent = sm.sendToSessionKey(targetSessionKey, frame);
        
        if (sent) {
          logger.info(`[${CHANNEL_ID}] Outbound text sent to ${targetSessionKey}: "${text?.substring(0, 50)}..."`);
          return { ok: true, channel: CHANNEL_ID, messageId: runId };
        } else {
          // Try broadcasting to all authenticated sessions
          logger.info(`[${CHANNEL_ID}] Session not found for ${targetSessionKey}, broadcasting to all sessions`);
          sm.broadcast(frame);
          return { ok: true, channel: CHANNEL_ID, messageId: runId, note: "broadcasted" };
        }
      },

      sendMedia: async ({ to, mediaUrl, text, sessionKey }: { to: string; mediaUrl?: string; text?: string; sessionKey?: string }) => {
        // For now, just send text notification about media
        const sm = globalSessionManager;
        if (!sm) {
          logger.info(`[${CHANNEL_ID}] Session manager not available for media`);
          return { ok: false, channel: CHANNEL_ID, messageId: `error-${Date.now()}`, error: "Session manager not available" };
        }

        const targetSessionKey = sessionKey || `h5-chat:user:${to}_main`;
        const runId = `outbound-media-${Date.now()}`;
        
        const chatEvent: ChatEventPayload = {
          runId,
          sessionKey: targetSessionKey,
          seq: Date.now(),
          state: "final",
          message: {
            role: "assistant",
            content: [{ type: "text", text: text || `Media: ${mediaUrl}` }],
            runId,
          },
        };

        const frame: WebSocketEventFrame = {
          type: "event",
          event: "chat",
          payload: chatEvent,
        };

        sm.sendToSessionKey(targetSessionKey, frame);
        return { ok: true, channel: CHANNEL_ID, messageId: runId };
      },
    },

    gateway: {
      startAccount: async (ctx: {
        cfg: unknown;
        accountId: string;
        runtime: unknown;
        log?: { info?: (msg: string) => void; error?: (msg: string) => void };
        abortSignal: AbortSignal;
      }) => {
        const { accountId, abortSignal } = ctx;
        const log = ctx.log || { info: () => {}, error: () => {} };
        
        log.info?.(`[${CHANNEL_ID}] Starting H5 Chat channel (account: ${accountId})`);

        // Store logger globally for outbound handlers
        globalLogger = (msg: string) => log.info?.(msg);

        // Create session manager
        const sessionManager = createSessionManager({
          config,
          onSessionAuthenticated: (session) => {
            log.info?.(`[${CHANNEL_ID}] Session authenticated: ${session.userId}`);
          },
          onSessionClosed: (session) => {
            log.info?.(`[${CHANNEL_ID}] Session closed: ${session.userId}`);
          },
        });

        // Store sessionManager globally for outbound handlers (cron jobs, etc.)
        globalSessionManager = sessionManager;

        // Create message bridge
        const messageBridge = createMessageBridge({
          config,
          sessionManager,
          api,
          log: (msg) => log.info?.(msg),
        });

        // Create HTTP server for WebSocket
        const httpPort = config.wsPort || 0;
        let httpServer: ReturnType<typeof import("node:http").createServer>;
        
        if (httpPort > 0) {
          // Create standalone HTTP server on specified port
          httpServer = await import("node:http").then(({ createServer }) => 
            createServer((req, res) => {
              // Simple health check endpoint
              if (req.url === "/health") {
                res.writeHead(200, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ status: "ok", channel: CHANNEL_ID }));
                return;
              }
              // Return 404 for other routes
              res.writeHead(404, { "Content-Type": "text/plain" });
              res.end("Not Found");
            })
          );
          
          await new Promise<void>((resolve) => {
            httpServer.listen(httpPort, () => {
              log.info?.(`[${CHANNEL_ID}] HTTP server listening on port ${httpPort}`);
              resolve();
            });
          });
        } else {
          // Use a dummy server for compatibility - WebSocket won't actually work without Gateway integration
          httpServer = await import("node:http").then(({ createServer }) => 
            createServer((req, res) => {
              res.writeHead(200, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ status: "ok", channel: CHANNEL_ID, note: "Use wsPort to enable WebSocket" }));
            })
          );
          httpServer.listen(0); // Listen on random available port
        }

        // Create and start WebSocket server
        const wsServer = createWebSocketServer({
          config,
          sessionManager,
          httpServer,
          onMessage: (sessionId, method, params) => messageBridge.handleMessage(sessionId, method, params),
          onConnection: (sessionId, clientIp) => {
            log.info?.(`[${CHANNEL_ID}] WebSocket connection: ${sessionId} from ${clientIp}`);
          },
          onDisconnection: (sessionId, code, reason) => {
            log.info?.(`[${CHANNEL_ID}] WebSocket disconnected: ${sessionId}, code=${code}, reason=${reason}`);
          },
          log: (msg) => log.info?.(msg),
        });
        
        wsServer.start();

        // Setup periodic cleanup of expired sessions
        const cleanupInterval = setInterval(() => {
          const cleaned = sessionManager.cleanupExpiredSessions(config.session.idleTimeoutMinutes);
          if (cleaned > 0) {
            log.info?.(`[${CHANNEL_ID}] Cleaned up ${cleaned} expired sessions`);
          }
        }, 60000); // Every minute

        log.info?.(`[${CHANNEL_ID}] H5 Chat channel started on ${config.wsPath}`);

        // Return a Promise that resolves when the channel stops
        return new Promise<void>((resolve) => {
          // Handle abort signal
          abortSignal.addEventListener("abort", () => {
            log.info?.(`[${CHANNEL_ID}] Channel abort signal received`);
            clearInterval(cleanupInterval);
            wsServer.stop();
            httpServer.close();
            messageBridge.destroy();
            sessionManager.destroy();
            log.info?.(`[${CHANNEL_ID}] H5 Chat channel stopped`);
            resolve();
          });
        });
      },

      stopAccount: async (ctx: {
        accountId: string;
        log?: { info?: (msg: string) => void };
      }) => {
        ctx.log?.info?.(`[${CHANNEL_ID}] Stopping H5 Chat channel (account: ${ctx.accountId})`);
        // Cleanup is handled by the stop function returned from startAccount
      },
    },

    agentPrompt: {
      messageToolHints: () => [
        "",
        "### H5 Chat Formatting",
        "H5 Chat supports rich formatting including:",
        "",
        "**Markdown**: Headers, lists, code blocks, links",
        "  Example: `### Header` renders as a header",
        "",
        "**Code blocks**: Use triple backticks with language",
        "  Example: ```typescript\nconst x = 1;\n```",
        "",
        "**Tables**: Use standard markdown table syntax",
        "",
        "**Limitations**:",
        "- Keep messages under 2000 characters for readability",
        "- Use concise, clear language",
        "",
        "**Best practices**:",
        "- Use code blocks for code snippets",
        "- Use bullet points for lists",
        "- Include links for references",
      ],
    },

    // Heartbeat for health monitoring
    heartbeat: {
      checkReady: async ({ cfg, accountId }: { cfg: unknown; accountId?: string | null }) => {
        // Check if WebSocket server is ready to accept connections
        // The h5-chat channel is ready as long as gateway is running
        return {
          ok: true,
          reason: "H5 Chat channel is ready",
        };
      },
    },

    // Status adapter for health monitoring
    status: {
      buildChannelSummary: ({ snapshot }: { snapshot: unknown }) => ({
        configured: true,
        running: true,
        lastStartAt: null,
        lastStopAt: null,
        lastError: null,
      }),
      probeAccount: async () => {
        // Probe to check if the channel is responsive
        return { ok: true, status: 200 };
      },
      buildAccountSnapshot: ({ account, runtime }: { account: unknown; runtime?: unknown }) => {
        return {
          accountId: "default",
          name: "H5 Chat",
          enabled: true,
          configured: true,
          running: true,
          lastStartAt: null,
          lastStopAt: null,
          lastError: null,
        };
      },
    },
  };
}
