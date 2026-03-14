/**
 * Session Manager
 * Manages the mapping between H5 WebSocket clients and OpenClaw sessions
 * Handles authentication, session lifecycle, and message routing
 */

import type { H5ChatConfig } from "./config.js";
import type { H5ClientSession, WebSocketEventFrame } from "./types.js";
import type { WebSocket as WSWebSocket } from "ws";

export interface SessionManager {
  // Session management
  createSession(connection: WSWebSocket, clientIp: string): string;
  authenticateSession(sessionId: string, userId: string, sessionKey: string): boolean;
  closeSession(sessionId: string): void;
  
  // Session lookup
  getSession(sessionId: string): H5ClientSession | undefined;
  getSessionByUserId(userId: string): H5ClientSession | undefined;
  getSessionBySessionKey(sessionKey: string): H5ClientSession | undefined;
  
  // Session queries
  getAllSessions(): H5ClientSession[];
  getAuthenticatedSessions(): H5ClientSession[];
  
  // Event broadcasting
  sendToSession(sessionId: string, frame: WebSocketEventFrame): boolean;
  sendToUser(userId: string, frame: WebSocketEventFrame): boolean;
  sendToSessionKey(sessionKey: string, frame: WebSocketEventFrame): boolean;
  broadcast(frame: WebSocketEventFrame): void;
  
  // Cleanup
  cleanupExpiredSessions(maxIdleMinutes: number): number;
  destroy(): void;
}

interface SessionManagerOptions {
  config: H5ChatConfig;
  onSessionAuthenticated?: (session: H5ClientSession) => void;
  onSessionClosed?: (session: H5ClientSession) => void;
}

export function createSessionManager(options: SessionManagerOptions): SessionManager {
  const { config, onSessionAuthenticated, onSessionClosed } = options;
  const sessions = new Map<string, H5ClientSession>();
  const userIdToSession = new Map<string, string>(); // userId -> sessionId
  const sessionKeyToSessions = new Map<string, Set<string>>(); // sessionKey -> Set<sessionId>
  
  let eventSeq = 0;
  
  function generateSessionId(): string {
    return `sess_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }
  
  function getNextSeq(): number {
    return ++eventSeq;
  }
  
  return {
    createSession(connection: WSWebSocket, clientIp: string): string {
      const sessionId = generateSessionId();
      const now = Date.now();
      
      const session: H5ClientSession = {
        userId: "", // Will be set after authentication
        sessionKey: "",
        wsConnection: connection,
        authenticated: false,
        connectedAt: now,
        lastActivityAt: now,
        clientInfo: {
          platform: "unknown",
          version: "unknown",
        },
      };
      
      sessions.set(sessionId, session);
      
      // Update activity on message
      const updateActivity = () => {
        session.lastActivityAt = Date.now();
      };
      
      connection.addEventListener("message", updateActivity);
      // Note: ws library doesn't support "pong" event, only browser WebSocket does
      
      return sessionId;
    },
    
    authenticateSession(sessionId: string, userId: string, sessionKey: string): boolean {
      const session = sessions.get(sessionId);
      if (!session) {
        return false;
      }
      
      // Note: Allow multiple sessions per user (for mobile roaming, multiple devices, etc.)
      // Multiple sessions are now supported by default
      
      // Update session
      session.userId = userId;
      session.sessionKey = sessionKey;
      session.authenticated = true;
      session.lastActivityAt = Date.now();
      
      // Update lookup maps (allow multiple sessionKeys to point to same user)
      userIdToSession.set(userId, sessionId);
      let sessionIds = sessionKeyToSessions.get(sessionKey);
      if (!sessionIds) {
        sessionIds = new Set();
        sessionKeyToSessions.set(sessionKey, sessionIds);
      }
      sessionIds.add(sessionId);
      
      // Notify callback
      onSessionAuthenticated?.(session);
      
      return true;
    },
    
    closeSession(sessionId: string): void {
      const session = sessions.get(sessionId);
      if (!session) {
        return;
      }
      
      // Remove from lookup maps
      if (session.userId) {
        userIdToSession.delete(session.userId);
      }
      if (session.sessionKey) {
        const sessionIds = sessionKeyToSessions.get(session.sessionKey);
        if (sessionIds) {
          sessionIds.delete(sessionId);
          if (sessionIds.size === 0) {
            sessionKeyToSessions.delete(session.sessionKey);
          }
        }
      }
      
      // Remove from sessions
      sessions.delete(sessionId);
      
      // Notify callback
      onSessionClosed?.(session);
    },
    
    getSession(sessionId: string): H5ClientSession | undefined {
      return sessions.get(sessionId);
    },
    
    getSessionByUserId(userId: string): H5ClientSession | undefined {
      const sessionId = userIdToSession.get(userId);
      if (!sessionId) {
        return undefined;
      }
      return sessions.get(sessionId);
    },
    
    getSessionBySessionKey(sessionKey: string): H5ClientSession | undefined {
      const sessionIds = sessionKeyToSessions.get(sessionKey);
      if (!sessionIds || sessionIds.size === 0) {
        return undefined;
      }
      // Return the first available session
      const sessionId = sessionIds.values().next().value;
      if (!sessionId) {
        return undefined;
      }
      return sessions.get(sessionId);
    },
    
    getAllSessions(): H5ClientSession[] {
      return Array.from(sessions.values());
    },
    
    getAuthenticatedSessions(): H5ClientSession[] {
      return Array.from(sessions.values()).filter(s => s.authenticated);
    },
    
    sendToSession(sessionId: string, frame: WebSocketEventFrame): boolean {
      const session = sessions.get(sessionId);
      if (!session || !session.authenticated) {
        return false;
      }
      
      try {
        const frameWithSeq = {
          ...frame,
          seq: getNextSeq(),
        };
        session.wsConnection.send(JSON.stringify(frameWithSeq));
        return true;
      } catch (error) {
        console.error(`[session-manager] Failed to send to session ${sessionId}:`, error);
        return false;
      }
    },
    
    sendToUser(userId: string, frame: WebSocketEventFrame): boolean {
      const sessionId = userIdToSession.get(userId);
      if (!sessionId) {
        return false;
      }
      return this.sendToSession(sessionId, frame);
    },
    
    sendToSessionKey(sessionKey: string, frame: WebSocketEventFrame): boolean {
      const sessionIds = sessionKeyToSessions.get(sessionKey);
      if (!sessionIds || sessionIds.size === 0) {
        return false;
      }
      // Send to all sessions with this key
      let success = false;
      for (const sessionId of sessionIds) {
        if (this.sendToSession(sessionId, frame)) {
          success = true;
        }
      }
      return success;
    },
    
    broadcast(frame: WebSocketEventFrame): void {
      const frameWithSeq = {
        ...frame,
        seq: getNextSeq(),
      };
      
      const message = JSON.stringify(frameWithSeq);
      
      for (const session of sessions.values()) {
        if (!session.authenticated) {
          continue;
        }
        
        try {
          session.wsConnection.send(message);
        } catch (error) {
          console.error(`[session-manager] Failed to broadcast to session:`, error);
        }
      }
    },
    
    cleanupExpiredSessions(maxIdleMinutes: number): number {
      const now = Date.now();
      const maxIdleMs = maxIdleMinutes * 60 * 1000;
      let cleaned = 0;
      
      for (const [sessionId, session] of sessions.entries()) {
        if (now - session.lastActivityAt > maxIdleMs) {
          try {
            session.wsConnection.close(4000, "Session idle timeout");
          } catch {
            // Ignore close errors
          }
          this.closeSession(sessionId);
          cleaned++;
        }
      }
      
      return cleaned;
    },
    
    destroy(): void {
      // Close all sessions
      for (const [sessionId, session] of sessions.entries()) {
        try {
          session.wsConnection.close(4000, "Server shutting down");
        } catch {
          // Ignore close errors
        }
      }
      
      // Clear all maps
      sessions.clear();
      userIdToSession.clear();
      sessionKeyToSessions.clear();
    },
  };
}
