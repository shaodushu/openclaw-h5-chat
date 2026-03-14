import type { OpenClawPluginApi } from "openclaw/plugin-sdk";
import { createH5ChatPlugin } from "./src/channel.js";

/**
 * OpenClaw H5 Chat Channel Plugin
 * 
 * A WebSocket-based chat channel for mobile H5 clients with:
 * - JWT authentication (verified by plugin, issued by Next.js frontend)
 * - Real-time bidirectional communication
 * - Rich media support (voice, video, files)
 * - Tool call display and streaming responses
 */

const plugin = {
  id: "h5-chat",
  name: "H5 Chat",
  description: "WebSocket-based H5 chat channel with JWT authentication",
  version: "1.0.0",
  
  register(api: OpenClawPluginApi) {
    const pluginInstance = createH5ChatPlugin(api);
    api.registerChannel({ plugin: pluginInstance });
    
    api.logger.info("[h5-chat] Plugin registered successfully");
  },
};

export default plugin;
