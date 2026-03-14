import { useState, useCallback, useEffect, useRef } from 'react';
import { useWebSocket } from './useWebSocket';
import { ChatMessage, MessageContent, ToolCall, ToolResult } from '@/types/chat';
import { WebSocketMessage } from '@/types/websocket';

export function useChat() {
  const { messages, sendMessage, isConnected } = useWebSocket();
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [currentRunId, setCurrentRunId] = useState<string | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [streamingText, setStreamingText] = useState<string>('');
  const [activeToolCalls, setActiveToolCalls] = useState<Map<string, ToolCall>>(new Map());
  const [toolResults, setToolResults] = useState<Map<string, ToolResult>>(new Map());
  
  const chatMessagesRef = useRef<ChatMessage[]>(chatMessages);
  const activeToolCallsRef = useRef<Map<string, ToolCall>>(activeToolCalls);
  const toolResultsRef = useRef<Map<string, ToolResult>>(toolResults);

  // 更新 refs
  useEffect(() => {
    chatMessagesRef.current = chatMessages;
    activeToolCallsRef.current = activeToolCalls;
    toolResultsRef.current = toolResults;
  }, [chatMessages, activeToolCalls, toolResults]);

  const handleEvent = useCallback((event: WebSocketMessage) => {
    console.log('[handleEvent] Received event:', event.event, event);
    if (event.type !== 'event') return;

    switch (event.event) {
      case 'chat':
        handleChatEvent(event.payload);
        break;
      case 'agent':
        handleAgentEvent(event.payload);
        break;
      case 'typing':
        handleTypingEvent(event.payload);
        break;
      case 'history':
        handleHistoryEvent(event.payload);
        break;
      default:
        console.log('[handleEvent] Unknown event type:', event.event);
    }
  }, []);

  const handleChatEvent = useCallback((payload: any) => {
    console.log('[handleChatEvent] Received payload:', payload);
    const { runId, sessionKey, state, message } = payload;
    console.log('[handleChatEvent] State:', state, 'Message:', message);
    
    if (state === 'delta') {
      // 流式文本更新
      if (message.content?.[0]?.type === 'text') {
        setStreamingText(prev => prev + message.content[0].text);
      }
    } else if (state === 'final') {
      // 完成一条消息
      const newMessage: ChatMessage = {
        id: `msg-${Date.now()}`,
        role: 'assistant',
        content: chatMessagesRef.current.length > 0 
          ? [...chatMessagesRef.current[chatMessagesRef.current.length - 1].content, ...message.content]
          : message.content,
        timestamp: Date.now(),
        runId
      };
      
      setChatMessages(prev => [...prev, newMessage]);
      setStreamingText('');
      setIsTyping(false);
      setCurrentRunId(null);
    }
  }, []);

  const handleAgentEvent = useCallback((payload: any) => {
    console.log('[handleAgentEvent] Received payload:', payload);
    const { runId, stream, data } = payload;
    console.log('[handleAgentEvent] Stream:', stream, 'Data:', data);
    
    if (stream === 'tool') {
      handleToolEvent(data, runId);
    } else if (stream === 'assistant') {
      // 处理 Assistant 思考过程
      if (data.phase === 'delta') {
        // 可以显示思考过程
        console.log('Assistant thinking:', data.text);
      }
    } else if (stream === 'lifecycle') {
      if (data.phase === 'started') {
        setCurrentRunId(runId);
        setIsTyping(true);
      } else if (data.phase === 'completed' || data.phase === 'aborted') {
        setIsTyping(false);
        setCurrentRunId(null);
      }
    }
  }, []);

  const handleToolEvent = useCallback((data: any, runId: string) => {
    const { phase, name, toolCallId, args, partialResult, result } = data;
    
    if (phase === 'start') {
      const toolCall: ToolCall = {
        id: toolCallId,
        name,
        arguments: args,
        status: 'running',
        startTime: Date.now()
      };
      
      setActiveToolCalls(prev => {
        const newMap = new Map(prev);
        newMap.set(toolCallId, toolCall);
        return newMap;
      });
      
      // 添加到当前消息的工具调用部分
      const toolCallContent: MessageContent = {
        type: 'toolcall',
        name,
        arguments: args
      };
      
      updateLastMessageContent([toolCallContent]);
      
    } else if (phase === 'update') {
      // 更新工具调用状态
      setActiveToolCalls(prev => {
        const newMap = new Map(prev);
        const existing = newMap.get(toolCallId);
        if (existing) {
          newMap.set(toolCallId, {
            ...existing,
            partialResult
          });
        }
        return newMap;
      });
      
    } else if (phase === 'result') {
      // 工具调用完成
      const toolResult: ToolResult = {
        id: toolCallId,
        name,
        result,
        endTime: Date.now()
      };
      
      setToolResults(prev => {
        const newMap = new Map(prev);
        newMap.set(toolCallId, toolResult);
        return newMap;
      });
      
      // 从运行中移除
      setActiveToolCalls(prev => {
        const newMap = new Map(prev);
        newMap.delete(toolCallId);
        return newMap;
      });
      
      // 添加到当前消息的工具结果部分
      const toolResultContent: MessageContent = {
        type: 'toolresult',
        name,
        text: JSON.stringify(result, null, 2)
      };
      
      updateLastMessageContent([toolResultContent]);
    }
  }, []);

  const updateLastMessageContent = useCallback((newContent: MessageContent[]) => {
    setChatMessages(prev => {
      if (prev.length === 0) return prev;
      
      const lastIndex = prev.length - 1;
      const lastMessage = prev[lastIndex];
      
      const updatedMessage = {
        ...lastMessage,
        content: [...lastMessage.content, ...newContent]
      };
      
      const newMessages = [...prev];
      newMessages[lastIndex] = updatedMessage;
      return newMessages;
    });
  }, []);

  const handleTypingEvent = useCallback((payload: any) => {
    setIsTyping(payload.isTyping);
  }, []);

  const handleHistoryEvent = useCallback((payload: any) => {
    if (payload.messages && Array.isArray(payload.messages)) {
      const historyMessages: ChatMessage[] = payload.messages.map((msg: any) => ({
        id: msg.id || `hist-${Date.now()}`,
        role: msg.role,
        content: msg.content || [{ type: 'text', text: msg.message || '' }],
        timestamp: msg.timestamp || Date.now()
      }));
      
      setChatMessages(prev => [...historyMessages, ...prev]);
    }
  }, []);

  const handleResponse = useCallback((response: WebSocketMessage) => {
    if (!response.ok) {
      console.error('Request failed:', response.error);
    }
  }, []);

  // 处理 WebSocket 消息
  useEffect(() => {
    console.log('[useChat] Messages received:', messages.length);
    messages.forEach((wsMessage, index) => {
      console.log('[useChat] Processing message:', index, wsMessage.type, wsMessage);
      if (wsMessage.type === 'event') {
        handleEvent(wsMessage);
      } else if (wsMessage.type === 'res') {
        handleResponse(wsMessage);
      } else if (wsMessage.type === 'req') {
        // 忽略请求消息
        console.log('[useChat] Ignoring request message');
      }
    });
  }, [messages, handleEvent, handleResponse]);

  const sendUserMessage = useCallback((content: string, attachments?: any[]) => {
    if (!isConnected) {
      console.error('Cannot send message: WebSocket not connected');
      return;
    }

    // 创建用户消息
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: [{ type: 'text', text: content }],
      timestamp: Date.now()
    };

    setChatMessages(prev => [...prev, userMessage]);
    
    // 发送到 WebSocket
    sendMessage(content, attachments);
    setIsTyping(true);
  }, [isConnected, sendMessage]);

  const abortCurrentConversation = useCallback(() => {
    if (currentRunId) {
      // 这里需要调用 WebSocket 的 abort 方法
      console.log('Aborting conversation:', currentRunId);
      setIsTyping(false);
      setStreamingText('');
      setCurrentRunId(null);
    }
  }, [currentRunId]);

  const clearChat = useCallback(() => {
    setChatMessages([]);
    setActiveToolCalls(new Map());
    setToolResults(new Map());
    setStreamingText('');
    setIsTyping(false);
    setCurrentRunId(null);
  }, []);

  return {
    // 状态
    messages: chatMessages,
    isTyping,
    streamingText,
    isConnected,
    activeToolCalls: Array.from(activeToolCalls.values()),
    toolResults: Array.from(toolResults.values()),
    currentRunId,
    
    // 操作
    sendMessage: sendUserMessage,
    abortCurrentConversation,
    clearChat,
    
    // 历史
    loadHistory: useCallback((before?: string, limit?: number) => {
      // 这里需要调用 WebSocket 的 loadHistory 方法
      console.log('Loading history:', { before, limit });
    }, []),
    
    // 辅助
    hasActiveToolCalls: activeToolCalls.size > 0,
    getToolCall: (toolCallId: string) => activeToolCalls.get(toolCallId) || toolResults.get(toolCallId)
  };
}