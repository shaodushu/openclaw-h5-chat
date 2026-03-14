/**
 * H5 Chat Plugin Type Definitions
 * Core types for the plugin including WebSocket frames, messages, and session management
 */

import type { WebSocket as WSWebSocket } from "ws";

// WebSocket Frame Types
export type WebSocketFrameType = "req" | "res" | "event";

export interface WebSocketRequestFrame {
  type: "req";
  id: string;
  method: string;
  params?: unknown;
}

export interface WebSocketResponseFrame {
  type: "res";
  id: string;
  ok: boolean;
  payload?: unknown;
  error?: {
    code: string;
    message: string;
    details?: unknown;
    retryable?: boolean;
    retryAfterMs?: number;
  };
}

export interface WebSocketEventFrame {
  type: "event";
  event: string;
  payload?: unknown;
  seq?: number;
  stateVersion?: {
    presence: number;
    health: number;
  };
}

export type WebSocketFrame = WebSocketRequestFrame | WebSocketResponseFrame | WebSocketEventFrame;

// Content block types for messages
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

// Message types
export interface ChatMessage {
  id?: string;
  role: "user" | "assistant";
  content: ContentBlock[];
  timestamp?: number;
  runId?: string;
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
export type ToolPhase = "start" | "update" | "result";
export type LifecyclePhase = "started" | "completed" | "aborted";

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
  phase: LifecyclePhase;
  agentId?: string;
}

// Typing event payload
export interface TypingEventPayload {
  sessionKey: string;
  isTyping: boolean;
}

// History event payload
export interface HistoryEventPayload {
  sessionKey: string;
  messages: ChatMessage[];
  hasMore: boolean;
}

// Request method types
export type RequestMethod =
  | "h5.auth"
  | "h5.message.send"
  | "h5.message.abort"
  | "h5.message.history"
  | "ping";

// Request params types
export interface AuthRequestParams {
  token: string;
  clientVersion?: string;
  platform?: string;
}

export interface SendMessageParams {
  sessionKey: string;
  message: string;
  idempotencyKey?: string;
  attachments?: Array<{
    type: string;
    mimeType: string;
    data: string;
    fileName: string;
  }>;
}

export interface AbortMessageParams {
  sessionKey: string;
  runId: string;
}

export interface HistoryRequestParams {
  sessionKey: string;
  before?: string;
  limit?: number;
}

export interface PingParams {
  timestamp: number;
}

// Session types
export interface H5ClientSession {
  userId: string;
  sessionKey: string;
  wsConnection: WSWebSocket;
  authenticated: boolean;
  connectedAt: number;
  lastActivityAt: number;
  clientInfo?: {
    version?: string;
    platform?: string;
  };
}

// JWT payload type (what we expect from the frontend)
export interface JWTPayload {
  sub: string; // userId
  userId: string;
  sessionKey?: string;
  iat: number;
  exp: number;
  iss?: string;
  aud?: string;
}

// Attachment type for file uploads
export interface Attachment {
  type: "image" | "audio" | "video" | "file";
  mimeType: string;
  data: string; // base64 or URL
  fileName: string;
}
