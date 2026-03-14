import React from 'react';
import MessageBubble from './MessageBubble';
import { ChatMessage } from '@/types/chat';
import { cn } from '@/lib/utils';

interface MessageListProps {
  messages: ChatMessage[];
}

export default function MessageList({ messages }: MessageListProps) {
  if (messages.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64">
        <div className="text-center">
          <div className="h-12 w-12 mx-auto rounded-full bg-gradient-to-r from-blue-500/20 to-purple-500/20 flex items-center justify-center mb-4">
            <div className="h-6 w-6 rounded-full bg-gradient-to-r from-blue-400 to-purple-400" />
          </div>
          <h3 className="text-lg font-medium text-white mb-2">Start a conversation</h3>
          <p className="text-gray-400 text-sm max-w-md">
            This is your chat with OpenClaw. Ask questions, request actions, or explore capabilities.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {messages.map((message, index) => {
        const previousMessage = index > 0 ? messages[index - 1] : null;
        const showTimestamp = !previousMessage || 
          message.timestamp - previousMessage.timestamp > 5 * 60 * 1000; // 5分钟间隔
        
        return (
          <div key={message.id}>
            {showTimestamp && (
              <div className="text-center my-6">
                <div className="inline-block px-3 py-1 rounded-full bg-gray-800/50 text-gray-400 text-xs">
                  {formatTime(message.timestamp)}
                </div>
              </div>
            )}
            
            <div className={cn(
              "flex gap-3",
              message.role === 'user' ? 'justify-end' : 'justify-start'
            )}>
              <MessageBubble message={message} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now.getTime() - timestamp;
  
  // 今天
  if (date.toDateString() === now.toDateString()) {
    return `Today ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  
  // 昨天
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return `Yesterday ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  
  // 一周内
  if (diff < 7 * 24 * 60 * 60 * 1000) {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return `${days[date.getDay()]} ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  
  // 更早
  return date.toLocaleDateString([], { 
    month: 'short', 
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}