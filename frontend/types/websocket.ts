/**
 * WebSocket Protocol Types
 * Compatible with OpenClaw native protocol
 */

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

// Alias for backwards compatibility
export type WebSocketMessage = WebSocketFrame;

// Request methods
export type RequestMethod =
  | "h5.auth"
  | "h5.message.send"
  | "h5.message.abort"
  | "h5.message.history"
  | "ping";

// Request params
export interface AuthRequestParams {
  token: string;
  clientVersion?: string;
  platform?: string;
}

export interface SendMessageParams {
  sessionKey: string;
  message: string;
  idempotencyKey?: string;
  attachments?: Attachment[];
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

// Attachment
export interface Attachment {
  type: "image" | "audio" | "video" | "file";
  mimeType: string;
  data: string;
  fileName: string;
}
