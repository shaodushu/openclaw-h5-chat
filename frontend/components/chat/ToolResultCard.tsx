import React, { useState } from 'react';
import { ToolResult } from '@/types/chat';
import { cn } from '@/lib/utils';
import { 
  CheckCircle, 
  XCircle, 
  Copy,
  ChevronDown, 
  ChevronUp,
  FileText,
  Database,
  Globe,
  Terminal,
  Search,
  Calculator
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface ToolResultCardProps {
  toolResult: ToolResult;
  className?: string;
}

export default function ToolResultCard({ toolResult, className }: ToolResultCardProps) {
  const { name, result, text, endTime, startTime } = toolResult;
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  
  const duration = startTime && endTime ? endTime - startTime : 0;
  const hasResult = result && Object.keys(result).length > 0;
  const hasText = text && text.trim().length > 0;
  
  const getToolIcon = () => {
    const toolName = name.toLowerCase();
    
    if (toolName.includes('read') || toolName.includes('write') || toolName.includes('file')) {
      return <FileText className="h-4 w-4" />;
    }
    if (toolName.includes('search') || toolName.includes('find')) {
      return <Search className="h-4 w-4" />;
    }
    if (toolName.includes('calc') || toolName.includes('math')) {
      return <Calculator className="h-4 w-4" />;
    }
    if (toolName.includes('db') || toolName.includes('database') || toolName.includes('query')) {
      return <Database className="h-4 w-4" />;
    }
    if (toolName.includes('web') || toolName.includes('http') || toolName.includes('api')) {
      return <Globe className="h-4 w-4" />;
    }
    if (toolName.includes('exec') || toolName.includes('run') || toolName.includes('command')) {
      return <Terminal className="h-4 w-4" />;
    }
    
    return <FileText className="h-4 w-4" />;
  };
  
  const getResultType = () => {
    if (!result && !text) return 'empty';
    
    const resultObj = result || {};
    
    if (resultObj.error) return 'error';
    if (resultObj.content) return 'content';
    if (resultObj.data) return 'data';
    if (resultObj.success !== undefined) return 'boolean';
    if (typeof resultObj === 'string' || text) return 'text';
    
    return 'object';
  };
  
  const handleCopy = async () => {
    const content = hasResult ? JSON.stringify(result, null, 2) : text;
    if (content) {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };
  
  const resultType = getResultType();
  const isError = resultType === 'error';
  
  return (
    <Card className={cn(
      "border bg-gradient-to-r from-gray-800/50 to-gray-900/50 backdrop-blur-sm overflow-hidden",
      isError 
        ? "border-red-500/30 bg-red-900/10" 
        : "border-green-500/30 bg-green-900/10",
      className
    )}>
      {/* 头部 */}
      <div className="flex items-center justify-between p-3">
        <div className="flex items-center gap-2">
          <div className={cn(
            "h-8 w-8 rounded-lg flex items-center justify-center",
            isError ? "bg-red-500/20" : "bg-green-500/20"
          )}>
            {isError ? (
              <XCircle className="h-4 w-4 text-red-400" />
            ) : (
              <CheckCircle className="h-4 w-4 text-green-400" />
            )}
          </div>
          
          <div>
            <div className="font-medium text-gray-200 text-sm">
              {name} completed
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <span className="capitalize">{resultType}</span>
              {duration > 0 && (
                <>
                  <span>•</span>
                  <span>{formatDuration(duration)}</span>
                </>
              )}
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleCopy}
            className="h-7 w-7 text-gray-400 hover:text-gray-200 hover:bg-gray-700/50"
            title="Copy result"
          >
            <Copy className="h-3.5 w-3.5" />
          </Button>
          
          {(hasResult || hasText) && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsExpanded(!isExpanded)}
              className="h-7 w-7 text-gray-400 hover:text-gray-200 hover:bg-gray-700/50"
              title={isExpanded ? "Collapse" : "Expand"}
            >
              {isExpanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </Button>
          )}
        </div>
      </div>
      
      {/* 错误信息 */}
      {isError && result?.error && (
        <div className="px-3 pb-3">
          <div className="text-xs text-red-300 bg-red-900/30 rounded p-2">
            {typeof result.error === 'string' ? result.error : JSON.stringify(result.error)}
          </div>
        </div>
      )}
      
      {/* 展开的内容 */}
      {isExpanded && (hasResult || hasText) && (
        <div className="p-3 border-t border-gray-700/50">
          {hasText && !hasResult && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-gray-400">Result Text</div>
              <div className="text-sm text-gray-300 whitespace-pre-wrap bg-gray-900/30 rounded p-2">
                {text}
              </div>
            </div>
          )}
          
          {hasResult && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-gray-400">Result Data</div>
              <pre className="text-xs bg-gray-900/30 rounded p-2 overflow-x-auto">
                <code className="text-gray-300">
                  {JSON.stringify(result, null, 2)}
                </code>
              </pre>
            </div>
          )}
        </div>
      )}
      
      {/* 复制成功提示 */}
      {copied && (
        <div className="absolute top-2 right-12 px-2 py-1 bg-green-500/90 text-white text-xs rounded animate-fade-out">
          Copied!
        </div>
      )}
      
      {/* 简化的结果预览 */}
      {!isExpanded && (hasResult || hasText) && (
        <div className="px-3 pb-3">
          <div className="text-xs text-gray-400 truncate">
            {getPreviewText(result, text)}
          </div>
        </div>
      )}
    </Card>
  );
}

function getPreviewText(result: any, text?: string): string {
  if (text && !result) {
    return text.length > 100 ? text.substring(0, 100) + '...' : text;
  }
  
  if (result) {
    if (typeof result === 'string') {
      return result.length > 100 ? result.substring(0, 100) + '...' : result;
    }
    
    if (result.error) {
      return `Error: ${typeof result.error === 'string' ? result.error : 'See details'}`;
    }
    
    if (result.content) {
      const content = typeof result.content === 'string' ? result.content : JSON.stringify(result.content);
      return content.length > 100 ? content.substring(0, 100) + '...' : content;
    }
    
    if (result.data) {
      const data = typeof result.data === 'string' ? result.data : JSON.stringify(result.data);
      return `Data: ${data.length > 80 ? data.substring(0, 80) + '...' : data}`;
    }
    
    if (result.success !== undefined) {
      return `Success: ${result.success}`;
    }
    
    const jsonStr = JSON.stringify(result);
    return jsonStr.length > 120 ? jsonStr.substring(0, 120) + '...' : jsonStr;
  }
  
  return 'No result data';
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}