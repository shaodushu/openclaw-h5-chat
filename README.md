# OpenClaw H5 Chat Channel Plugin

基于 OpenClaw 底层 AI 操作能力的 H5 对话页面 Channel 插件。

## 项目结构

```
openclaw-h5-chat/
├── plugin/                    # OpenClaw 插件代码
│   ├── index.ts              # 插件入口
│   ├── openclaw.plugin.json  # 插件清单
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── channel.ts        # Channel 插件核心
│       ├── config.ts         # 配置定义 (Zod Schema)
│       ├── types.ts          # 类型定义
│       ├── auth.ts           # JWT 验证模块
│       ├── websocket-server.ts # WebSocket 服务器
│       ├── session-manager.ts  # 会话管理
│       └── message-bridge.ts   # 消息桥接层
│
└── frontend/                  # Next.js H5 前端
    ├── app/
    │   ├── layout.tsx
    │   ├── page.tsx          # 聊天主页面
    │   ├── login/page.tsx    # 登录页面
    │   └── api/auth/route.ts # JWT 签发 API
    ├── components/
    │   └── ui/               # shadcn/ui 组件
    ├── lib/
    │   ├── utils.ts
    │   └── auth.ts           # 认证工具
    ├── stores/
    │   └── auth.ts           # 认证状态管理
    ├── types/
    │   ├── websocket.ts
    │   ├── chat.ts
    │   └── auth.ts
    ├── package.json
    ├── tailwind.config.ts
    └── next.config.ts
```

## 功能特性

- **JWT Token 认证**: Next.js 前端签发，插件端验证
- **WebSocket 实时通信**: 兼容 OpenClaw 原生协议
- **富媒体消息**: 支持文字、图片、语音、视频
- **工具调用展示**: 完整支持 OpenClaw 的 agent 事件
- **流式响应**: AI 回复实时打字机效果

## 技术栈

### 插件端
- TypeScript
- Zod (配置验证)
- jose (JWT 验证)
- ws (WebSocket)

### 前端端
- Next.js 15
- React 19
- Tailwind CSS
- shadcn/ui
- Zustand (状态管理)

## 配置示例

### OpenClaw 配置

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
            "secret": "your-secret-key",
            "issuer": "openclaw-h5-chat",
            "audience": "openclaw-plugin"
          },
          "allowedOrigins": ["http://localhost:3000"]
        }
      }
    }
  }
}
```

### 前端环境变量

```bash
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=7d
NEXT_PUBLIC_WS_URL=ws://localhost:3456/h5-chat/ws
```

## 开发计划

- [x] 分析 OpenClaw 通信协议
- [x] 创建插件基础结构
- [x] 实现配置定义
- [x] 实现 Channel 插件核心
- [x] 实现 JWT 验证模块
- [x] 实现 WebSocket 服务器
- [x] 实现会话管理
- [x] 实现消息桥接层
- [x] 创建前端项目结构
- [x] 实现前端认证
- [ ] 实现完整聊天功能
- [ ] 实现富媒体功能
- [ ] UI polish
- [ ] 端到端测试

## License

MIT
