/**
 * WebSocket Server
 * Handles WebSocket connections from H5 clients
 * Manages connection lifecycle, authentication, and message routing
 */

import type { IncomingMessage, Server as HttpServer } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer as WSWebSocketServer, WebSocket } from "ws";
import type { H5ChatConfig } from "./config.js";
import type { SessionManager } from "./session-manager.js";
import { verifyToken, isTokenExpired, extractUserId } from "./auth.js";
import {
  type WebSocketRequestFrame,
  type WebSocketResponseFrame,
  type AuthRequestParams,
  type SendMessageParams,
  type AbortMessageParams,
  type HistoryRequestParams,
  type PingParams,
} from "./types.js";

export interface WebSocketServer {
  start(): void;
  stop(): void;
  isRunning(): boolean;
}

export interface WebSocketServerOptions {
  config: H5ChatConfig;
  sessionManager: SessionManager;
  httpServer: HttpServer;
  onMessage: (sessionId: string, method: string, params: unknown) => Promise<unknown>;
  onConnection?: (sessionId: string, clientIp: string) => void;
  onDisconnection?: (sessionId: string, code: number, reason: string) => void;
  log?: (message: string) => void;
}

export function createWebSocketServer(options: WebSocketServerOptions): WebSocketServer {
  const {
    config,
    sessionManager,
    httpServer,
    onMessage,
    onConnection,
    onDisconnection,
    log,
  } = options;

  const logger = {
    info: (msg: string) => log?.(`[ws-server] ${msg}`),
    error: (msg: string) => log?.(`[ws-server] ERROR: ${msg}`),
  };

  const wsPath = config.wsPath;
  const connections = new Map<string, { socket: WebSocket; sessionId: string }>();
  let isRunningFlag = false;
  let wss: WSWebSocketServer | null = null;

  // Store pending requests for response correlation
  const pendingRequests = new Map<string, (response: WebSocketResponseFrame) => void>();

  // Handle WebSocket connection
  const handleWebSocketConnection = (
    socket: WebSocket | Duplex,
    request: IncomingMessage,
    clientIp: string
  ) => {
    const sessionId = sessionManager.createSession(socket as WebSocket, clientIp);
    connections.set(sessionId, { socket: socket as WebSocket, sessionId });
    
    logger.info(`New connection: ${sessionId} from ${clientIp}`);
    onConnection?.(sessionId, clientIp);

    // Handle messages
    const messageHandler = async (data: unknown) => {
      try {
        const frame = JSON.parse(String(data)) as WebSocketRequestFrame;
        await handleFrame(sessionId, frame);
      } catch (error) {
        logger.error(`Failed to handle message: ${error}`);
        sendErrorResponse(socket as WebSocket, "", "PARSE_ERROR", "Invalid message format");
      }
    };

    // Handle close
    const closeHandler = (code: number, reason: string | Buffer) => {
      // Log detailed close information for debugging
      let closeReason = "no reason";
      if (typeof reason === 'string') {
        closeReason = reason;
      } else if (reason instanceof Buffer) {
        closeReason = new TextDecoder().decode(reason);
      }
      logger.info(`Connection closed: ${sessionId}, code=${code}, reason="${closeReason}"`);
      connections.delete(sessionId);
      sessionManager.closeSession(sessionId);
      onDisconnection?.(sessionId, code, closeReason);
    };

    // Attach handlers
    (socket as WebSocket).addEventListener("message", (event) => {
      messageHandler(event.data);
    });
    
    (socket as WebSocket).addEventListener("close", (event) => {
      closeHandler(event.code, event.reason);
    });
    
    (socket as WebSocket).addEventListener("error", (error) => {
      logger.error(`WebSocket error for ${sessionId}: ${error}`);
    });

    // Send welcome message
    sendResponse(socket as WebSocket, {
      type: "res",
      id: "welcome",
      ok: true,
      payload: {
        message: "Connected to OpenClaw H5 Chat",
        requiresAuth: true,
      },
    });
  };

  // Handle incoming frames
  const handleFrame = async (sessionId: string, frame: WebSocketRequestFrame): Promise<void> => {
    const session = sessionManager.getSession(sessionId);
    if (!session) {
      return;
    }

    const socket = connections.get(sessionId)?.socket;
    if (!socket) {
      return;
    }

    // Special handling for auth method
    if (frame.method === "h5.auth") {
      await handleAuth(sessionId, socket, frame);
      return;
    }

    // Check authentication for other methods
    if (!session.authenticated) {
      sendErrorResponse(socket, frame.id, "AUTH_REQUIRED", "Authentication required");
      return;
    }

    // Handle other methods
    try {
      const result = await onMessage(sessionId, frame.method, frame.params);
      sendResponse(socket, {
        type: "res",
        id: frame.id,
        ok: true,
        payload: result,
      });
    } catch (error) {
      const err = error as Error;
      logger.error(`Handler error for ${frame.method}: ${err.message}`);
      sendErrorResponse(socket, frame.id, "HANDLER_ERROR", err.message);
    }
  };

  // Handle authentication
  const handleAuth = async (
    sessionId: string,
    socket: WebSocket,
    frame: WebSocketRequestFrame
  ): Promise<void> => {
    const params = frame.params as AuthRequestParams;
    
    if (!params?.token) {
      sendErrorResponse(socket, frame.id, "AUTH_MISSING_TOKEN", "Token is required");
      return;
    }

    // Quick expiry check before full verification
    if (isTokenExpired(params.token)) {
      sendErrorResponse(socket, frame.id, "AUTH_TOKEN_EXPIRED", "Token has expired");
      return;
    }

    // Verify token
    const result = await verifyToken(params.token, config.jwt);
    
    if (!result.valid) {
      sendErrorResponse(socket, frame.id, result.code, result.error);
      return;
    }

    // Update client info
    const session = sessionManager.getSession(sessionId);
    if (session) {
      session.clientInfo = {
        version: params.clientVersion,
        platform: params.platform,
      };
    }

    // Authenticate session
    const userId = result.payload.userId;
    const sessionKey = result.payload.sessionKey || userId;
    
    sessionManager.authenticateSession(sessionId, userId, sessionKey);

    logger.info(`Session authenticated: ${sessionId}, user=${userId}, sessionKey=${sessionKey}`);

    // Send auth response
    const authResponse: WebSocketResponseFrame = {
      type: "res",
      id: frame.id,
      ok: true,
      payload: {
        userId,
        sessionKey,
        sessionDefaults: {
          defaultAgentId: "default",
          mainSessionKey: sessionKey,
        },
      },
    };
    
    logger.info(`Sending auth response for session ${sessionId}`);
    sendResponse(socket, authResponse);
    logger.info(`Auth response sent successfully for session ${sessionId}`);
  };

  // Send response to client
  const sendResponse = (socket: WebSocket, response: WebSocketResponseFrame): void => {
    try {
      socket.send(JSON.stringify(response));
    } catch (error) {
      logger.error(`Failed to send response: ${error}`);
    }
  };

  // Send error response
  const sendErrorResponse = (
    socket: WebSocket,
    id: string,
    code: string,
    message: string,
    retryable = false
  ): void => {
    sendResponse(socket, {
      type: "res",
      id,
      ok: false,
      error: {
        code,
        message,
        retryable,
      },
    });
  };

  // Get client IP from request
  const getClientIp = (request: IncomingMessage): string => {
    const forwarded = request.headers["x-forwarded-for"];
    if (forwarded) {
      return String(forwarded).split(",")[0].trim();
    }
    return request.socket.remoteAddress || "unknown";
  };

  return {
    start(): void {
      if (isRunningFlag) {
        return;
      }
      
      // Create WebSocket server attached to the HTTP server
      wss = new WSWebSocketServer({
        noServer: true,
        path: wsPath,
      });

      // Handle WebSocket connections
      wss.on("connection", (ws: WebSocket, request: IncomingMessage) => {
        const clientIp = getClientIp(request);
        handleWebSocketConnection(ws, request, clientIp);
      });

      // Handle upgrade requests from HTTP server
      httpServer.on("upgrade", (request: IncomingMessage, socket: Duplex, head: Buffer) => {
        const url = request.url || "";
        
        // Check if this is our WebSocket path
        if (!url.startsWith(wsPath)) {
          return;
        }

        wss?.handleUpgrade(request, socket, head, (ws) => {
          wss?.emit("connection", ws, request);
        });
      });

      isRunningFlag = true;
      logger.info(`WebSocket server started on path ${wsPath}`);
    },

    stop(): void {
      if (!isRunningFlag) {
        return;
      }
      
      // Close all connections
      for (const [sessionId, { socket }] of connections.entries()) {
        try {
          socket.close(4000, "Server stopping");
        } catch {
          // Ignore close errors
        }
        sessionManager.closeSession(sessionId);
      }
      connections.clear();
      
      // Close WebSocket server
      if (wss) {
        wss.close();
        wss = null;
      }
      
      isRunningFlag = false;
      logger.info("WebSocket server stopped");
    },

    isRunning(): boolean {
      return isRunningFlag;
    },
  };
}

// Helper function to parse request params
type RequestParams =
  | AuthRequestParams
  | SendMessageParams
  | AbortMessageParams
  | HistoryRequestParams
  | PingParams;

export function parseRequestParams<T extends RequestParams>(
  method: string,
  params: unknown
): T | null {
  if (!params || typeof params !== "object") {
    return null;
  }

  return params as T;
}
