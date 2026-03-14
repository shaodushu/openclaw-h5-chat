import { useEffect, useRef, useState, useCallback } from 'react';
import { WebSocketClient } from '@/lib/websocket-client';
import { WebSocketMessage } from '@/types/websocket';
import { useAuthStore } from '@/stores/auth';

// Global connection manager
class ConnectionManager {
  private connections = new Map<string, {
    client: WebSocketClient;
    refCount: number;
    messageCallbacks: Set<(msg: WebSocketMessage) => void>;
    connectionCallbacks: Set<(connected: boolean) => void>;
    errorCallbacks: Set<(err: Error) => void>;
  }>();

  getOrCreate(url: string): { client: WebSocketClient; subscribe: Function; unsubscribe: Function } {
    let entry = this.connections.get(url);
    
    if (!entry) {
      const client = new WebSocketClient(url);
      entry = {
        client,
        refCount: 0,
        messageCallbacks: new Set(),
        connectionCallbacks: new Set(),
        errorCallbacks: new Set()
      };
      
      client.onMessage((msg) => {
        entry!.messageCallbacks.forEach(cb => cb(msg));
      });
      
      client.onConnection((connected) => {
        entry!.connectionCallbacks.forEach(cb => cb(connected));
      });
      
      client.onError((err) => {
        entry!.errorCallbacks.forEach(cb => cb(err));
      });
      
      this.connections.set(url, entry);
    }

    return {
      client: entry.client,
      subscribe: (callbacks: {
        onMessage?: (msg: WebSocketMessage) => void;
        onConnection?: (connected: boolean) => void;
        onError?: (err: Error) => void;
      }) => {
        entry!.refCount++;
        if (callbacks.onMessage) entry!.messageCallbacks.add(callbacks.onMessage);
        if (callbacks.onConnection) entry!.connectionCallbacks.add(callbacks.onConnection);
        if (callbacks.onError) entry!.errorCallbacks.add(callbacks.onError);
        
        return () => {
          if (callbacks.onMessage) entry!.messageCallbacks.delete(callbacks.onMessage);
          if (callbacks.onConnection) entry!.connectionCallbacks.delete(callbacks.onConnection);
          if (callbacks.onError) entry!.errorCallbacks.delete(callbacks.onError);
          entry!.refCount--;
          
          if (entry!.refCount <= 0) {
            entry!.client.disconnect();
            this.connections.delete(url);
          }
        };
      },
      unsubscribe: () => {
        entry!.refCount--;
        if (entry!.refCount <= 0) {
          entry!.client.disconnect();
          this.connections.delete(url);
        }
      }
    };
  }
}

const connectionManager = new ConnectionManager();

export function useWebSocket() {
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState<WebSocketMessage[]>([]);
  const [error, setError] = useState<Error | null>(null);
  const { token } = useAuthStore();
  
  const wsUrl = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3456/h5-chat/ws';
  const clientRef = useRef<WebSocketClient | null>(null);
  const unsubscribeRef = useRef<Function | null>(null);
  const isMountedRef = useRef(true);

  // Connect function
  const connect = useCallback(() => {
    if (!token || !isMountedRef.current) return;

    // Clean up previous subscription
    if (unsubscribeRef.current) {
      unsubscribeRef.current();
      unsubscribeRef.current = null;
    }

    const { client, subscribe } = connectionManager.getOrCreate(wsUrl);
    clientRef.current = client;

    // Subscribe to events
    unsubscribeRef.current = subscribe({
      onMessage: (msg: WebSocketMessage) => {
        if (!isMountedRef.current) return;
        setMessages(prev => [...prev, msg]);
      },
      onConnection: (connected: boolean) => {
        if (!isMountedRef.current) return;
        setIsConnected(connected);
      },
      onError: (err: Error) => {
        if (!isMountedRef.current) return;
        setError(err);
      }
    });

    // If we have a token, connect
    client.connect(token);
  }, [token, wsUrl]);

  // Disconnect function
  const disconnect = useCallback(() => {
    if (unsubscribeRef.current) {
      unsubscribeRef.current();
      unsubscribeRef.current = null;
    }
    clientRef.current = null;
    setIsConnected(false);
    setMessages([]);
  }, []);

  // Send message function
  const sendMessage = useCallback((content: string, attachments?: any[]) => {
    if (clientRef.current && isConnected) {
      clientRef.current.sendMessage(content, attachments);
    } else {
      console.error('Cannot send message: WebSocket not connected');
    }
  }, [isConnected]);

  const send = useCallback((message: WebSocketMessage) => {
    if (clientRef.current && isConnected) {
      clientRef.current.send(message);
    } else {
      console.error('Cannot send: WebSocket not connected');
    }
  }, [isConnected]);

  const abortCurrentRun = useCallback((runId: string) => {
    if (clientRef.current && isConnected) {
      clientRef.current.abortCurrentRun(runId);
    }
  }, [isConnected]);

  const loadHistory = useCallback((before?: string, limit = 50) => {
    if (clientRef.current && isConnected) {
      clientRef.current.loadHistory(before, limit);
    }
  }, [isConnected]);

  // Main effect for connection management
  useEffect(() => {
    isMountedRef.current = true;
    
    if (token) {
      connect();
    }

    return () => {
      isMountedRef.current = false;
      disconnect();
    };
  }, [token, connect, disconnect]);

  return {
    isConnected,
    messages,
    error,
    sendMessage,
    send,
    abortCurrentRun,
    loadHistory,
    connect,
    disconnect,
    getClient: () => clientRef.current
  };
}
