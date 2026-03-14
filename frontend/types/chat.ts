/**
 * Chat Types
 * Message, events, and conversation types
 */

// Content block types
export type ContentBlockType = "text" | "image" | "audio" | "video" | "file" | "toolcall" | "toolresult";

export interface TextContentBlock {
  type: "text";
  text: string;
}

export interface ImageContentBlock {
  type: "image";
  source: {
    type: "base64" | "url";
    media_type?: string;
    data?: string;
    url?: string;
  };
}

export interface AudioContentBlock {
  type: "audio";
  source: {
    type: "base64" | "url";
    format?: string;
    data?: string;
    url?: string;
  };
}

export interface VideoContentBlock {
  type: "video";
  source: {
    type: "base64" | "url";
    format?: string;
    data?: string;
    url?: string;
  };
}

export interface FileContentBlock {
  type: "file";
  fileName: string;
  mimeType: string;
  size?: number;
  url?: string;
}

export interface ToolCallContentBlock {
  type: "toolcall";
  name: string;
  arguments: Record<string, unknown>;
}

export interface ToolResultContentBlock {
  type: "toolresult";
  name: string;
  text?: string;
  result?: unknown;
  isError?: boolean;
}

export type ContentBlock =
  | TextContentBlock
  | ImageContentBlock
  | AudioContentBlock
  | VideoContentBlock
  | FileContentBlock
  | ToolCallContentBlock
  | ToolResultContentBlock;

// Chat message
export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: ContentBlock[];
  timestamp: number;
  runId?: string;
  status?: "sending" | "sent" | "delivered" | "error";
}

// Chat event payload
export interface ChatEventPayload {
  runId: string;
  sessionKey: string;
  seq: number;
  state: "delta" | "final" | "aborted" | "error";
  message?: ChatMessage;
  errorMessage?: string;
  usage?: {
    input: number;
    output: number;
    totalTokens: number;
  };
  stopReason?: string;
}

// Agent event types
export type AgentStreamType = "tool" | "assistant" | "lifecycle";

export interface AgentEventPayload {
  runId: string;
  seq: number;
  stream: AgentStreamType;
  ts: number;
  data: AgentEventData;
  sessionKey?: string;
}

export type AgentEventData =
  | ToolStartData
  | ToolUpdateData
  | ToolResultData
  | AssistantData
  | LifecycleData;

export interface ToolStartData {
  phase: "start";
  name: string;
  toolCallId: string;
  args?: Record<string, unknown>;
}

export interface ToolUpdateData {
  phase: "update";
  name: string;
  toolCallId: string;
  partialResult?: unknown;
}

export interface ToolResultData {
  phase: "result";
  name: string;
  toolCallId: string;
  result?: unknown;
}

export interface AssistantData {
  phase: "delta";
  text?: string;
}

export interface LifecycleData {
  phase: "started" | "completed" | "aborted";
  agentId?: string;
}

// Typing event
export interface TypingEventPayload {
  sessionKey: string;
  isTyping: boolean;
}

// History event
export interface HistoryEventPayload {
  sessionKey: string;
  messages: ChatMessage[];
  hasMore: boolean;
}

// Tool stream entry (for UI state)
export interface ToolStreamEntry {
  toolCallId: string;
  runId: string;
  name: string;
  args?: Record<string, unknown>;
  output?: string;
  status: "running" | "completed" | "error";
  startedAt: number;
  updatedAt: number;
}
