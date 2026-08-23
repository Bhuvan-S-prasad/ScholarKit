import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { serve } from "@hono/node-server";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import dotenv from "dotenv";
import { ScholarKitMcpServer } from "@scholarkit/local-mcp";
import { mcpAuthMiddleware } from "./auth.js";
import { webhookRoutes } from "./webhooks.js";
import { startBackgroundScheduler } from "./scheduler.js";

// Load environment variables
dotenv.config();

export const app = new Hono();

// Global Middleware
app.use("*", cors());
app.use("*", logger());

// Health & Status Endpoint
app.get("/health", (c) => {
  return c.json({
    status: "ok",
    service: "scholarkit-remote-mcp",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    features: {
      authProtected: Boolean(process.env.MCP_API_KEY || process.env.CLERK_SECRET_KEY),
      telegramBot: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    },
  });
});

// Mount Webhook Routes
app.route("/webhooks", webhookRoutes);

// Active SSE Session Map
const sseTransports = new Map<string, SSEServerTransport>();

// Instantiate ScholarKit MCP Server instance
const mcpServer = new ScholarKitMcpServer(true);

// 1. Establish SSE Stream (GET /sse)
app.get("/sse", mcpAuthMiddleware, async (c) => {
  const req = (c.env as any)?.incoming || (c.req as any).raw;
  const res = (c.env as any)?.outgoing || (c as any).res;

  console.log("[remote-mcp:sse] Client establishing new SSE connection...");

  const transport = new SSEServerTransport("/message", res);
  const sessionId = transport.sessionId;
  sseTransports.set(sessionId, transport);

  transport.onclose = () => {
    console.log(`[remote-mcp:sse] Session closed: ${sessionId}`);
    sseTransports.delete(sessionId);
  };

  await mcpServer.getServerInstance().connect(transport);
  console.log(`[remote-mcp:sse] Session connected: ${sessionId}`);

  // Return a streaming response or hold connection open
  return new Promise<void>(() => {});
});

// 2. Handle Client JSON-RPC Messages (POST /message)
app.post("/message", mcpAuthMiddleware, async (c) => {
  const sessionId = c.req.query("sessionId");

  if (!sessionId || !sseTransports.has(sessionId)) {
    return c.json(
      {
        error: "SessionNotFound",
        message: `No active SSE session found for sessionId: ${sessionId}`,
      },
      404
    );
  }

  const transport = sseTransports.get(sessionId)!;
  const req = (c.env as any)?.incoming || (c.req as any).raw;
  const res = (c.env as any)?.outgoing || (c as any).res;

  await transport.handlePostMessage(req, res);
  return c.text("Accepted", 202);
});

// Start Background Scheduler & Server
export function startServer(port = Number(process.env.PORT) || 3000) {
  const scheduler = startBackgroundScheduler(60000);

  const server = serve(
    {
      fetch: app.fetch,
      port,
    },
    (info) => {
      console.log("=================================================");
      console.log(`  ScholarKit Remote MCP Server running on port ${info.port}`);
      console.log(`  • SSE Endpoint:     http://localhost:${info.port}/sse`);
      console.log(`  • Message Endpoint: http://localhost:${info.port}/message`);
      console.log(`  • Health Check:     http://localhost:${info.port}/health`);
      console.log(`  • Telegram Webhook: http://localhost:${info.port}/webhooks/telegram`);
      console.log("=================================================");
    }
  );

  const shutdown = () => {
    console.log("[remote-mcp] Shutting down server gracefully...");
    scheduler.stop();
    server.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  return server;
}

// Automatically launch when executed directly
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("index.ts")) {
  startServer();
}
