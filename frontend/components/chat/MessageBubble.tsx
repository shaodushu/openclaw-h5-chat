import React from 'react';
import { ChatMessage, MessageContent } from '@/types/chat';
import { Avatar } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import MarkdownRenderer from './MarkdownRenderer';
import ToolCallCard from './ToolCallCard';
import ToolResultCard from './ToolResultCard';

interface MessageBubbleProps {
  message: ChatMessage;
}

export default function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user';
  const isAssistant = message.role === 'assistant';
  
  return (
    <div className={cn(
      "flex gap-3 max-w-3xl",
      isUser ? 'flex-row-reverse' : 'flex-row'
    )}>
      {/* 头像 */}
      <Avatar className={cn(
        "h-8 w-8 flex-shrink-0",
        isUser ? 'bg-gradient-to-r from-blue-500 to-cyan-500' : 'bg-gradient-to-r from-purple-500 to-pink-500'
      )}>
        <div className="text-white text-xs font-bold">
          {isUser ? 'U' : 'AI'}
        </div>
      </Avatar>
      
      {/* 消息内容 */}
      <div className={cn(
        "flex flex-col gap-2",
        isUser ? 'items-end' : 'items-start'
      )}>
        <div className={cn(
          "rounded-2xl px-4 py-3",
          isUser 
            ? 'bg-gradient-to-r from-blue-500/20 to-blue-600/20 border border-blue-500/30' 
            : 'bg-gradient-to-r from-gray-800/50 to-gray-900/50 border border-gray-700/50',
          "backdrop-blur-sm shadow-lg"
        )}>
          {renderContent(message.content)}
        </div>
        
        {/* 时间戳 */}
        <div className="text-xs text-gray-500 px-1">
          {formatTime(message.timestamp)}
        </div>
      </div>
    </div>
  );
}

function renderContent(content: MessageContent[]) {
  return (
    <div className="space-y-3">
      {content.map((item, index) => {
        switch (item.type) {
          case 'text':
            return (
              <div key={index} className="text-gray-100 whitespace-pre-wrap">
                <MarkdownRenderer content={item.text} />
              </div>
            );
            
          case 'toolcall':
            return (
              <div key={index} className="mt-3">
                <ToolCallCard toolCall={{
                  id: `toolcall-${index}`,
                  name: item.name,
                  arguments: item.arguments,
                  status: 'running',
                  startTime: Date.now()
                }} />
              </div>
            );
            
          case 'toolresult':
            return (
              <div key={index} className="mt-3">
                <ToolResultCard toolResult={{
                  id: `toolresult-${index}`,
                  name: item.name,
                  result: {},
                  text: item.text || '',
                  endTime: Date.now()
                }} />
              </div>
            );
            
          case 'image':
            return (
              <div key={index} className="mt-3">
                <img 
                  src={item.url || item.data} 
                  alt="Image" 
                  className="rounded-lg max-w-sm border border-gray-700"
                />
              </div>
            );
            
          case 'file':
            return (
              <div key={index} className="mt-3 p-3 bg-gray-800/30 rounded-lg border border-gray-700">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded bg-gray-700 flex items-center justify-center">
                    <span className="text-xs">📄</span>
                  </div>
                  <div>
                    <div className="text-sm font-medium text-gray-200">{item.fileName}</div>
                    <div className="text-xs text-gray-400">{item.fileType}</div>
                  </div>
                </div>
              </div>
            );
            
          default:
            return null;
        }
      })}
    </div>
  );
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}