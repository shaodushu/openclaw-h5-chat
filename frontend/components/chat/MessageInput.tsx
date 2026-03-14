import React, { useState, useRef, KeyboardEvent, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { Paperclip, Mic, Send, Smile, Image as ImageIcon } from 'lucide-react';

interface MessageInputProps {
  onSend: (content: string, attachments?: any[]) => void;
  disabled?: boolean;
}

export default function MessageInput({ onSend, disabled = false }: MessageInputProps) {
  const [inputValue, setInputValue] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  
  const handleSend = () => {
    if (inputValue.trim() && !disabled) {
      onSend(inputValue.trim());
      setInputValue('');
      
      // 聚焦并重置高度
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };
  
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
    
    // Ctrl + Enter 换行
    if (e.key === 'Enter' && e.ctrlKey) {
      setInputValue(prev => prev + '\n');
    }
  };
  
  const handleFileUpload = () => {
    // 文件上传逻辑
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*,audio/*,video/*,.pdf,.txt,.md';
    input.multiple = true;
    
    input.onchange = (e) => {
      const files = (e.target as HTMLInputElement).files;
      if (files && files.length > 0) {
        // 这里可以处理文件上传
        console.log('Files selected:', files);
        
        // 如果是图片，可以预览
        const fileArray = Array.from(files);
        const attachments = fileArray.map(file => ({
          type: file.type.startsWith('image') ? 'image' : 'file',
          fileName: file.name,
          fileType: file.type,
          size: file.size
        }));
        
        if (inputValue.trim()) {
          onSend(inputValue.trim(), attachments);
        } else {
          onSend(`Uploaded ${files.length} file(s)`, attachments);
        }
        setInputValue('');
      }
    };
    
    input.click();
  };
  
  const handleImageUpload = () => {
    // 图片上传逻辑
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    
    input.onchange = (e) => {
      const files = (e.target as HTMLInputElement).files;
      if (files && files.length > 0) {
        // 这里可以处理图片上传
        console.log('Images selected:', files);
        
        const attachments = Array.from(files).map(file => ({
          type: 'image',
          fileName: file.name,
          fileType: file.type,
          size: file.size
        }));
        
        if (inputValue.trim()) {
          onSend(inputValue.trim(), attachments);
        } else {
          onSend(`Uploaded ${files.length} image(s)`, attachments);
        }
        setInputValue('');
      }
    };
    
    input.click();
  };
  
  const handleVoiceRecord = () => {
    if (!isRecording) {
      // 开始录音
      setIsRecording(true);
      
      // 这里可以集成语音识别 API
      console.log('Start recording...');
      
      // 模拟录音
      setTimeout(() => {
        setIsRecording(false);
        // 模拟语音识别结果
        const voiceText = "This is a simulated voice message.";
        setInputValue(prev => prev + voiceText);
      }, 3000);
    } else {
      // 停止录音
      setIsRecording(false);
      console.log('Stop recording...');
    }
  };
  
  // 自动调整文本区域高度
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [inputValue]);
  
  return (
    <div className="w-full">
      {/* 快捷操作栏 */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleFileUpload}
            disabled={disabled}
            className="h-8 w-8 text-gray-400 hover:text-gray-200 hover:bg-gray-700/50"
          >
            <Paperclip className="h-4 w-4" />
          </Button>
          
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleImageUpload}
            disabled={disabled}
            className="h-8 w-8 text-gray-400 hover:text-gray-200 hover:bg-gray-700/50"
          >
            <ImageIcon className="h-4 w-4" />
          </Button>
          
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleVoiceRecord}
            disabled={disabled}
            className={cn(
              "h-8 w-8",
              isRecording 
                ? "text-red-400 bg-red-500/20 hover:bg-red-500/30" 
                : "text-gray-400 hover:text-gray-200 hover:bg-gray-700/50"
            )}
          >
            <Mic className="h-4 w-4" />
          </Button>
          
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={disabled}
            className="h-8 w-8 text-gray-400 hover:text-gray-200 hover:bg-gray-700/50"
          >
            <Smile className="h-4 w-4" />
          </Button>
        </div>
        
        <div className="text-xs text-gray-500">
          Press <span className="px-1 py-0.5 bg-gray-700 rounded">Enter</span> to send, 
          <span className="px-1 py-0.5 bg-gray-700 rounded mx-1">Ctrl+Enter</span> for new line
        </div>
      </div>
      
      {/* 输入区域 */}
      <div className="flex gap-2">
        <div className="flex-1 relative">
          <Textarea
            ref={textareaRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your message here..."
            disabled={disabled}
            className={cn(
              "min-h-[44px] max-h-[120px] resize-none",
              "bg-gray-900/50 border-gray-700 text-gray-100",
              "placeholder:text-gray-500",
              "focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20",
              "backdrop-blur-sm"
            )}
            rows={1}
          />
          
          {isRecording && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
              <span className="text-xs text-red-400">Recording...</span>
            </div>
          )}
        </div>
        
        <Button
          onClick={handleSend}
          disabled={!inputValue.trim() || disabled}
          className={cn(
            "h-[44px] px-4",
            "bg-gradient-to-r from-blue-500 to-purple-500",
            "hover:from-blue-600 hover:to-purple-600",
            "disabled:from-gray-700 disabled:to-gray-700 disabled:text-gray-500",
            "transition-all duration-200"
          )}
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
      
      {/* 提示信息 */}
      {disabled && (
        <div className="mt-2 text-xs text-yellow-500 flex items-center gap-1">
          <div className="h-1.5 w-1.5 rounded-full bg-yellow-500 animate-pulse" />
          <span>Connecting to server...</span>
        </div>
      )}
    </div>
  );
}