import { WebSocketFrame, WebSocketMessage } from '@/types/websocket';

export class WebSocketClient {
  private ws: WebSocket | null = null;
  private url: string;
  private token: string | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectTimeout = 3000;
  private pingInterval = 30000;
  private pingTimer: NodeJS.Timeout | null = null;
  private shouldReconnect = true;
  
  private messageQueue: WebSocketMessage[] = [];
  private isConnected = false;
  
  private onMessageCallbacks: ((message: WebSocketMessage) => void)[] = [];
  private onConnectionCallbacks: ((connected: boolean) => void)[] = [];
  private onErrorCallbacks: ((error: Error) => void)[] = [];

  constructor(url: string) {
    this.url = url;
  }

  connect(token: string): void {
    this.token = token;
    this.shouldReconnect = true;
    this.disconnect();
    
    const wsUrl = `${this.url}?token=${token}`;
    this.ws = new WebSocket(wsUrl);
    
    this.ws.onopen = () => {
      console.log('WebSocket connected');
      this.isConnected = true;
      this.reconnectAttempts = 0;
      
      // 发送认证请求
      this.send({
        type: 'req',
        id: 'auth-001',
        method: 'h5.auth',
        params: {
          token,
          clientVersion: '1.0.0',
          platform: 'mobile-web'
        }
      });
      
      // 启动心跳
      this.startPing();
      
      this.onConnectionCallbacks.forEach(callback => callback(true));
      
      // 发送队列中的消息
      this.messageQueue.forEach(msg => this.send(msg));
      this.messageQueue = [];
    };
    
    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const message: WebSocketMessage = data;
        
        // 处理认证响应
        if (message.type === 'res' && message.id === 'auth-001') {
          if (message.ok) {
            console.log('Authentication successful:', message.payload);
          } else {
            console.error('Authentication failed:', message.error);
            this.disconnect();
          }
        }
        
        this.onMessageCallbacks.forEach(callback => callback(message));
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };
    
    this.ws.onclose = (event) => {
      console.log('[WebSocket] Connection closed, code:', event.code, 'reason:', event.reason);
      this.isConnected = false;
      this.stopPing();
      
      this.onConnectionCallbacks.forEach(callback => callback(false));
      
      // Only reconnect if shouldReconnect is true and conditions are met
      if (!this.shouldReconnect) {
        console.log('[WebSocket] Reconnect disabled, not reconnecting');
        return;
      }
      
      // Only reconnect on abnormal close (not 1000, not 4001)
      // 4001 = server closing due to new session, which will cause infinite loop
      if (this.reconnectAttempts < this.maxReconnectAttempts && 
          event.code !== 1000 && 
          event.code !== 4001) {
        setTimeout(() => {
          if (!this.shouldReconnect) {
            console.log('[WebSocket] Reconnect cancelled during timeout');
            return;
          }
          this.reconnectAttempts++;
          console.log(`Reconnecting... attempt ${this.reconnectAttempts}`);
          this.connect(token);
        }, this.reconnectTimeout);
      } else if (event.code === 1000) {
        console.log('[WebSocket] Normal close, not reconnecting');
      } else if (event.code === 4001) {
        console.log('[WebSocket] Server closed due to new session, not reconnecting to avoid loop');
      }
    };
    
    this.ws.onerror = (error) => {
      console.error('[WebSocket] Error:', error);
      this.onErrorCallbacks.forEach(callback => callback(new Error('WebSocket connection error')));
    };
  }

  disconnect(): void {
    this.shouldReconnect = false;
    if (this.ws) {
      this.stopPing();
      // Use code 1000 (normal close) to prevent triggering reconnect
      this.ws.close(1000, "Client disconnect");
      this.ws = null;
      this.isConnected = false;
    }
  }

  send(message: WebSocketMessage): void {
    console.log('[WebSocket] Sending message:', message.method, message.id);
    if (!this.isConnected) {
      this.messageQueue.push(message);
      console.log('[WebSocket] Not connected, queued message');
      return;
    }
    
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
      console.log('[WebSocket] Message sent successfully');
    } else {
      console.warn('WebSocket not ready, queuing message');
      this.messageQueue.push(message);
    }
  }

  sendMessage(content: string, attachments?: any[]): void {
    const message: WebSocketMessage = {
      type: 'req',
      id: `msg-${Date.now()}`,
      method: 'h5.message.send',
      params: {
        sessionKey: 'default', // 实际应从认证响应中获取
        message: content,
        idempotencyKey: `uuid-${Date.now()}`,
        attachments
      }
    };
    this.send(message);
  }

  abortCurrentRun(runId: string): void {
    const message: WebSocketMessage = {
      type: 'req',
      id: `abort-${Date.now()}`,
      method: 'h5.message.abort',
      params: {
        sessionKey: 'default',
        runId
      }
    };
    this.send(message);
  }

  loadHistory(before?: string, limit = 50): void {
    const message: WebSocketMessage = {
      type: 'req',
      id: `history-${Date.now()}`,
      method: 'h5.message.history',
      params: {
        sessionKey: 'default',
        before,
        limit
      }
    };
    this.send(message);
  }

  onMessage(callback: (message: WebSocketMessage) => void): void {
    this.onMessageCallbacks.push(callback);
  }

  onConnection(callback: (connected: boolean) => void): void {
    this.onConnectionCallbacks.push(callback);
  }

  onError(callback: (error: Error) => void): void {
    this.onErrorCallbacks.push(callback);
  }

  removeMessageCallback(callback: (message: WebSocketMessage) => void): void {
    this.onMessageCallbacks = this.onMessageCallbacks.filter(cb => cb !== callback);
  }

  removeConnectionCallback(callback: (connected: boolean) => void): void {
    this.onConnectionCallbacks = this.onConnectionCallbacks.filter(cb => cb !== callback);
  }

  removeErrorCallback(callback: (error: Error) => void): void {
    this.onErrorCallbacks = this.onErrorCallbacks.filter(cb => cb !== callback);
  }

  private startPing(): void {
    this.pingTimer = setInterval(() => {
      this.send({
        type: 'req',
        id: `ping-${Date.now()}`,
        method: 'ping',
        params: { timestamp: Date.now() }
      });
    }, this.pingInterval);
  }

  private stopPing(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  getConnectionStatus(): boolean {
    return this.isConnected;
  }

  getMessageQueueLength(): number {
    return this.messageQueue.length;
  }
}