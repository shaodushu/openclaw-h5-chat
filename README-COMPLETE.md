# OpenClaw H5 Chat Channel

基于 OpenClaw 的完整 H5 聊天应用，支持实时通信、工具调用和富媒体功能。

## 🚀 功能特性

### 🔗 实时通信
- WebSocket 双向通信（兼容 OpenClaw 原生协议）
- 实时消息发送与接收
- 打字指示器和状态更新
- 心跳机制和自动重连

### 🛠️ 工具调用支持
- 完整的工具调用生命周期显示
- 实时工具执行状态更新
- 工具参数和结果展示
- 支持多工具并行执行

### 📱 富媒体功能
- **Markdown 渲染**：支持代码块、表格、列表等
- **文件上传**：拖拽上传，支持图片、音频、视频、文档
- **语音消息**：录音和语音识别
- **图片预览**：内联图片显示

### 🔐 认证与安全
- JWT 认证（前端签发，插件验证）
- Token 自动刷新
- 会话管理和隔离
- CORS 和速率限制

### 🎨 现代化 UI
- Glassmorphism 玻璃拟态设计
- 响应式布局，支持移动端
- 流畅的动画效果
- Dark theme 优化

## 📁 项目结构

```
openclaw-h5-chat/
├── plugin/                    # OpenClaw 插件
│   ├── src/
│   │   ├── channel.ts        # Channel 插件核心
│   │   ├── config.ts         # Zod 配置验证
│   │   ├── auth.ts           # JWT 验证
│   │   ├── websocket-server.ts # WebSocket 服务器
│   │   ├── message-bridge.ts # 消息桥接层
│   │   └── session-manager.ts # 会话管理
│   ├── openclaw.plugin.json  # 插件清单
│   └── package.json
│
└── frontend/                 # Next.js H5 前端
    ├── app/
    │   ├── page.tsx         # 主聊天页面
    │   ├── login/page.tsx   # 登录页面
    │   └── api/auth/route.ts # JWT 签发 API
    ├── components/
    │   ├── chat/            # 聊天组件
    │   │   ├── ChatContainer.tsx
    │   │   ├── MessageList.tsx
    │   │   ├── MessageBubble.tsx
    │   │   ├── MessageInput.tsx
    │   │   ├── ToolCallCard.tsx
    │   │   ├── ToolResultCard.tsx
    │   │   ├── MarkdownRenderer.tsx
    │   │   └── FileUploader.tsx
    │   └── ui/              # shadcn/ui 组件
    ├── hooks/
    │   ├── useWebSocket.ts  # WebSocket Hook
    │   ├── useChat.ts       # 聊天逻辑 Hook
    │   └── useAuth.ts       # 认证 Hook
    ├── lib/
    │   ├── websocket-client.ts # WebSocket 客户端
    │   └── auth.ts          # 认证工具
    └── types/               # TypeScript 类型定义
```

## 🚀 快速开始

### 1. 安装依赖

**插件端：**
```bash
cd /home/shaodushu/Code/openclaw-h5-chat/plugin
npm install
npm run build
```

**前端：**
```bash
cd /home/shaodushu/Code/openclaw-h5-chat/frontend
npm install
```

### 2. 配置环境变量

**创建 .env.local 文件：**
```bash
cd /home/shaodushu/Code/openclaw-h5-chat/frontend
cp .env.local.example .env.local
```

**编辑 .env.local：**
```bash
# JWT 配置
JWT_SECRET=your-secret-key-min-32-characters
JWT_EXPIRES_IN=7d
JWT_ISSUER=openclaw-h5-chat
JWT_AUDIENCE=openclaw-plugin

# WebSocket 连接
NEXT_PUBLIC_WS_URL=ws://localhost:3456/h5-chat/ws

# 其他配置
NEXT_PUBLIC_APP_NAME=OpenClaw Chat
NEXT_PUBLIC_MAX_FILE_SIZE=10485760
```

### 3. 配置 OpenClaw 插件

在 OpenClaw 配置文件中添加：

```json
{
  "channels": {
    "h5-chat": {
      "enabled": true,
      "accounts": {
        "default": {
          "wsPort": 3456,
          "wsPath": "/h5-chat/ws",
          "jwt": {
            "secret": "your-secret-key-min-32-characters",
            "issuer": "openclaw-h5-chat",
            "audience": "openclaw-plugin",
            "algorithms": ["HS256"]
          },
          "allowedOrigins": ["http://localhost:3000"],
          "features": {
            "enableVoice": true,
            "enableVideo": true,
            "enableFileUpload": true
          }
        }
      }
    }
  }
}
```

### 4. 启动应用

**启动前端开发服务器：**
```bash
cd /home/shaodushu/Code/openclaw-h5-chat/frontend
npm run dev
```

**访问应用：**
- 打开浏览器访问 `http://localhost:3000`
- 使用默认账号登录（可在代码中配置）

## 🔧 开发指南

### 添加新的工具调用支持

1. **在类型定义中添加工具类型**
```typescript
// types/chat.ts
export interface MyToolCall extends ToolCall {
  customField: string;
}
```

2. **在 Hook 中处理工具事件**
```typescript
// hooks/useChat.ts
case 'my_tool':
  handleMyToolEvent(data);
  break;
```

3. **创建工具展示组件**
```typescript
// components/chat/MyToolCard.tsx
export default function MyToolCard({ toolCall }: { toolCall: MyToolCall }) {
  // 自定义渲染逻辑
}
```

### 扩展消息类型

1. **更新消息类型**
```typescript
// types/chat.ts
export type MessageContent = {
  type: 'text' | 'image' | 'file' | 'toolcall' | 'toolresult' | 'video' | 'audio';
  // 其他字段...
};
```

2. **更新消息渲染器**
```typescript
// components/chat/MessageBubble.tsx
case 'video':
  return <VideoPlayer src={item.url} />;
```

### 自定义主题

1. **修改 Tailwind 配置**
```typescript
// tailwind.config.ts
theme: {
  extend: {
    colors: {
      primary: 'your-color',
    }
  }
}
```

2. **更新全局样式**
```css
/* app/globals.css */
:root {
  --primary: your-color;
}
```

## 🧪 测试

### 单元测试
```bash
cd frontend
npm test
```

### 端到端测试
1. 启动 OpenClaw 服务
2. 启动插件和前端
3. 测试完整聊天流程

## 🔌 API 文档

### WebSocket 协议

**连接：**
```
ws://your-server/h5-chat/ws?token=jwt_token
```

**认证请求：**
```json
{
  "type": "req",
  "id": "auth-001",
  "method": "h5.auth",
  "params": {
    "token": "jwt_token",
    "clientVersion": "1.0.0",
    "platform": "mobile-web"
  }
}
```

**发送消息：**
```json
{
  "type": "req",
  "id": "msg-001",
  "method": "h5.message.send",
  "params": {
    "sessionKey": "user_123_main",
    "message": "Hello",
    "attachments": []
  }
}
```

### REST API

**获取 JWT Token：**
```
POST /api/auth
{
  "username": "user",
  "password": "pass"
}
```

## 🐛 故障排除

### 常见问题

1. **WebSocket 连接失败**
   - 检查 OpenClaw 服务是否运行
   - 验证端口和路径配置
   - 检查 CORS 设置

2. **JWT 认证失败**
   - 确认密钥匹配
   - 检查 Token 有效期
   - 验证 issuer/audience

3. **文件上传失败**
   - 检查文件大小限制
   - 验证文件类型
   - 确认存储路径权限

### 日志调试

**插件日志：**
```bash
cd plugin
npm run build -- --verbose
```

**前端日志：**
```bash
cd frontend
npm run dev -- --verbose
```

## 📄 许可证

MIT License

## 🤝 贡献

1. Fork 项目
2. 创建特性分支
3. 提交更改
4. 创建 Pull Request

## 📞 支持

如有问题，请：
- 查看详细文档
- 提交 Issue
- 加入社区讨论