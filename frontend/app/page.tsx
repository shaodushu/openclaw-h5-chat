'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/auth';
import ChatContainer from '@/components/chat/ChatContainer';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { 
  MessageSquare, 
  Zap, 
  Globe, 
  Shield, 
  Sparkles,
  Bot,
  Code,
  Cpu
} from 'lucide-react';

export default function HomePage() {
  const router = useRouter();
  const { isAuthenticated, user, isLoading } = useAuthStore();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
        <div className="text-center">
          <div className="h-12 w-12 mx-auto rounded-full bg-gradient-to-r from-blue-500/20 to-purple-500/20 flex items-center justify-center mb-4 animate-pulse">
            <div className="h-6 w-6 rounded-full bg-gradient-to-r from-blue-400 to-purple-400" />
          </div>
          <div className="text-gray-300">Loading chat...</div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null; // 会被重定向
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
      {/* 头部 */}
      <header className="border-b border-gray-700/50 bg-gray-900/30 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center">
                <Bot className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">OpenClaw Chat</h1>
                <p className="text-sm text-gray-400">Powered by AI with WebSocket & Tool Integration</p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              <div className="hidden md:flex items-center gap-4">
                <div className="flex items-center gap-2 text-sm text-gray-400">
                  <Zap className="h-4 w-4 text-green-400" />
                  <span>Real-time</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-400">
                  <Globe className="h-4 w-4 text-blue-400" />
                  <span>WebSocket</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-400">
                  <Cpu className="h-4 w-4 text-purple-400" />
                  <span>Tools Ready</span>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                <span className="text-sm text-gray-300">{user?.username || 'User'}</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* 侧边栏 */}
          <div className="lg:col-span-1 space-y-6">
            <Card className="bg-gray-800/30 border-gray-700/50 backdrop-blur-sm">
              <div className="p-4">
                <h3 className="font-medium text-white mb-3 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-yellow-400" />
                  Capabilities
                </h3>
                <ul className="space-y-2">
                  <li className="flex items-center gap-2 text-sm text-gray-300">
                    <div className="h-1.5 w-1.5 rounded-full bg-green-500" />
                    Real-time Chat
                  </li>
                  <li className="flex items-center gap-2 text-sm text-gray-300">
                    <div className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                    File Upload
                  </li>
                  <li className="flex items-center gap-2 text-sm text-gray-300">
                    <div className="h-1.5 w-1.5 rounded-full bg-purple-500" />
                    Voice Messages
                  </li>
                  <li className="flex items-center gap-2 text-sm text-gray-300">
                    <div className="h-1.5 w-1.5 rounded-full bg-yellow-500" />
                    Tool Integration
                  </li>
                  <li className="flex items-center gap-2 text-sm text-gray-300">
                    <div className="h-1.5 w-1.5 rounded-full bg-red-500" />
                    Markdown Support
                  </li>
                </ul>
              </div>
            </Card>

            <Card className="bg-gray-800/30 border-gray-700/50 backdrop-blur-sm">
              <div className="p-4">
                <h3 className="font-medium text-white mb-3 flex items-center gap-2">
                  <Code className="h-4 w-4 text-blue-400" />
                  Quick Actions
                </h3>
                <div className="space-y-2">
                  <Button 
                    variant="outline" 
                    className="w-full justify-start bg-gray-700/50 border-gray-600 text-gray-300 hover:bg-gray-600"
                    onClick={() => {/* 示例动作 */}}
                  >
                    Load History
                  </Button>
                  <Button 
                    variant="outline" 
                    className="w-full justify-start bg-gray-700/50 border-gray-600 text-gray-300 hover:bg-gray-600"
                    onClick={() => {/* 示例动作 */}}
                  >
                    Export Chat
                  </Button>
                  <Button 
                    variant="outline" 
                    className="w-full justify-start bg-gray-700/50 border-gray-600 text-gray-300 hover:bg-gray-600"
                    onClick={() => {/* 示例动作 */}}
                  >
                    Settings
                  </Button>
                </div>
              </div>
            </Card>

            <Card className="bg-gray-800/30 border-gray-700/50 backdrop-blur-sm">
              <div className="p-4">
                <h3 className="font-medium text-white mb-3 flex items-center gap-2">
                  <Shield className="h-4 w-4 text-green-400" />
                  Connection Status
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-400">WebSocket</span>
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                      <span className="text-sm text-green-400">Connected</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-400">JWT Auth</span>
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-2 rounded-full bg-green-500" />
                      <span className="text-sm text-green-400">Valid</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-400">Session</span>
                    <span className="text-sm text-blue-400">Active</span>
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* 主聊天区域 */}
          <div className="lg:col-span-3">
            <div className="h-[calc(100vh-12rem)] rounded-2xl overflow-hidden border border-gray-700/50 shadow-2xl">
              <ChatContainer />
            </div>
            
            {/* 底部信息 */}
            <div className="mt-4 text-center text-sm text-gray-500">
              <p>
                Powered by <span className="text-blue-400">OpenClaw</span> • 
                Secure <span className="text-green-400">JWT Authentication</span> • 
                Real-time <span className="text-purple-400">WebSocket</span>
              </p>
              <p className="mt-1">
                <MessageSquare className="h-3 w-3 inline mr-1" />
                Type your message or use voice/file upload for rich communication
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}