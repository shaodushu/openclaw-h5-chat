import React from 'react';
import { ToolCall } from '@/types/chat';
import { cn } from '@/lib/utils';
import { 
  Loader2, 
  CheckCircle, 
  AlertCircle, 
  Code,
  Clock,
  Terminal,
  Database,
  Search,
  Calculator,
  FileText,
  Globe,
  Settings
} from 'lucide-react';
import { Card } from '@/components/ui/card';

interface ToolCallCardProps {
  toolCall: ToolCall;
}

export default function ToolCallCard({ toolCall }: ToolCallCardProps) {
  const { name, arguments: args, status, startTime, partialResult, error } = toolCall;
  
  const duration = startTime ? Date.now() - startTime : 0;
  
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
    if (toolName.includes('config') || toolName.includes('setting')) {
      return <Settings className="h-4 w-4" />;
    }
    
    return <Code className="h-4 w-4" />;
  };
  
  const getStatusColor = () => {
    switch (status) {
      case 'running':
        return 'text-blue-400 bg-blue-500/20 border-blue-500/30';
      case 'completed':
        return 'text-green-400 bg-green-500/20 border-green-500/30';
      case 'failed':
        return 'text-red-400 bg-red-500/20 border-red-500/30';
      default:
        return 'text-gray-400 bg-gray-500/20 border-gray-500/30';
    }
  };
  
  const getStatusIcon = () => {
    switch (status) {
      case 'running':
        return <Loader2 className="h-3 w-3 animate-spin" />;
      case 'completed':
        return <CheckCircle className="h-3 w-3" />;
      case 'failed':
        return <AlertCircle className="h-3 w-3" />;
      default:
        return <Clock className="h-3 w-3" />;
    }
  };
  
  return (
    <Card className={cn(
      "border bg-gradient-to-r from-gray-800/50 to-gray-900/50 backdrop-blur-sm overflow-hidden",
      getStatusColor()
    )}>
      {/* 头部 */}
      <div className="flex items-center justify-between p-3 border-b border-gray-700/50">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-gray-700/50 flex items-center justify-center">
            {getToolIcon()}
          </div>
          
          <div>
            <div className="font-medium text-gray-200 text-sm">
              {name}
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <span className="flex items-center gap-1">
                {getStatusIcon()}
                <span className="capitalize">{status}</span>
              </span>
              {duration > 0 && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatDuration(duration)}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
        
        {partialResult && (
          <div className="text-xs text-gray-400">
            {Object.keys(partialResult).length} updates
          </div>
        )}
      </div>
      
      {/* 参数 */}
      {args && Object.keys(args).length > 0 && (
        <div className="p-3 border-b border-gray-700/50">
          <div className="text-xs font-medium text-gray-400 mb-2">Parameters</div>
          <pre className="text-xs bg-gray-900/50 rounded p-2 overflow-x-auto">
            <code className="text-gray-300">
              {JSON.stringify(args, null, 2)}
            </code>
          </pre>
        </div>
      )}
      
      {/* 部分结果 */}
      {partialResult && Object.keys(partialResult).length > 0 && (
        <div className="p-3 border-b border-gray-700/50">
          <div className="text-xs font-medium text-gray-400 mb-2">Partial Results</div>
          <pre className="text-xs bg-gray-900/50 rounded p-2 overflow-x-auto">
            <code className="text-gray-300">
              {JSON.stringify(partialResult, null, 2)}
            </code>
          </pre>
        </div>
      )}
      
      {/* 错误信息 */}
      {error && (
        <div className="p-3 bg-red-900/20">
          <div className="text-xs font-medium text-red-400 mb-1">Error</div>
          <div className="text-xs text-red-300">{error}</div>
        </div>
      )}
      
      {/* 进度条 */}
      {status === 'running' && (
        <div className="p-3 pt-0">
          <div className="h-1 w-full bg-gray-700/50 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-blue-500 to-purple-500 rounded-full animate-pulse"
              style={{ 
                width: `${Math.min((duration / 5000) * 100, 90)}%` 
              }}
            />
          </div>
        </div>
      )}
    </Card>
  );
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}