import React, { useState, useRef, useEffect } from 'react';
import { useChat } from '@/hooks/useChat';
import MessageList from './MessageList';
import MessageInput from './MessageInput';
import ToolCallCard from './ToolCallCard';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';
import { Avatar } from '@/components/ui/avatar';

export default function ChatContainer() {
  const {
    messages,
    isTyping,
    streamingText,
    isConnected,
    activeToolCalls,
    toolResults,
    sendMessage,
    abortCurrentConversation,
    clearChat,
    loadHistory
  } = useChat();

  const [showHistory, setShowHistory] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  // 自动滚动到最新消息
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = (content: string, attachments?: any[]) => {
    sendMessage(content, attachments);
  };

  const handleLoadHistory = () => {
    const lastMessageId = messages.length > 0 ? messages[messages.length - 1].id : undefined;
    loadHistory(lastMessageId, 20);
    setShowHistory(true);
  };

  return (
    <div className="flex flex-col h-full bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
      {/* 顶部状态栏 */}
      <div className="flex items-center justify-between p-4 border-b border-gray-700 bg-gray-800/50 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10 bg-gradient-to-r from-blue-500 to-purple-500">
            <div className="text-white font-bold">OC</div>
          </Avatar>
          <div>
            <h1 className="text-xl font-semibold text-white">OpenClaw Chat</h1>
            <div className="flex items-center gap-2">
              <div className={`h-2 w-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
              <span className="text-sm text-gray-400">
                {isConnected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleLoadHistory}
            className="bg-gray-700/50 border-gray-600 text-gray-300 hover:bg-gray-600"
          >
            Load History
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={clearChat}
            className="bg-gray-700/50 border-gray-600 text-gray-300 hover:bg-gray-600"
          >
            Clear Chat
          </Button>
          {isTyping && (
            <Button
              variant="destructive"
              size="sm"
              onClick={abortCurrentConversation}
              className="bg-red-500/20 border-red-600 text-red-300 hover:bg-red-600"
            >
              Stop
            </Button>
          )}
        </div>
      </div>

      {/* 聊天区域 */}
      <div className="flex-1 overflow-hidden">
        <ScrollArea ref={scrollAreaRef} className="h-full p-4">
          <div className="space-y-6">
            {showHistory && (
              <div className="text-center text-gray-500 text-sm mb-4">
                Showing historical messages...
              </div>
            )}
            
            <MessageList messages={messages} />
            
            {/* 工具调用展示 */}
            {activeToolCalls.length > 0 && (
              <div className="mt-4">
                <h3 className="text-sm font-medium text-gray-400 mb-2">Active Tools</h3>
                <div className="space-y-2">
                  {activeToolCalls.map((toolCall) => (
                    <ToolCallCard key={toolCall.id} toolCall={toolCall} />
                  ))}
                </div>
              </div>
            )}
            
            {/* 流式文本显示 */}
            {isTyping && streamingText && (
              <Card className="bg-gray-800/50 border-gray-700 p-4 mt-4 backdrop-blur-sm">
                <div className="flex items-center gap-2 mb-2">
                  <div className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
                  <span className="text-sm text-gray-400">AI is typing...</span>
                </div>
                <div className="text-gray-300 whitespace-pre-wrap">
                  {streamingText}
                </div>
              </Card>
            )}
          </div>
        </ScrollArea>
      </div>

      {/* 输入区域 */}
      <div className="p-4 border-t border-gray-700 bg-gray-800/50 backdrop-blur-sm">
        <MessageInput onSend={handleSendMessage} disabled={!isConnected || isTyping} />
      </div>
    </div>
  );
}