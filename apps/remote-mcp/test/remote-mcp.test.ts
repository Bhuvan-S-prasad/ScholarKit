import { describe, it, expect, beforeEach } from "bun:test";
import { app } from "../src/index.js";
import { prisma } from "@scholarkit/db";

process.env.NODE_ENV = "test";

describe("ScholarKit Remote MCP Server (Phase 3)", () => {
  describe("Health & System Status Endpoint", () => {
    it("returns HTTP 200 with service metadata", async () => {
      const res = await app.request("/health");
      expect(res.status).toBe(200);

      const json = await res.json();
      expect(json.status).toBe("ok");
      expect(json.service).toBe("scholarkit-remote-mcp");
      expect(typeof json.timestamp).toBe("string");
      expect(typeof json.uptimeSeconds).toBe("number");
      expect(json.features).toBeDefined();
    });
  });

  describe("Authentication Middleware", () => {
    const originalApiKey = process.env.MCP_API_KEY;
    const originalNodeEnv = process.env.NODE_ENV;

    beforeEach(() => {
      process.env.MCP_API_KEY = "test-secret-key-12345";
    });

    it("rejects unauthorized requests with HTTP 401 when token is missing", async () => {
      const res = await app.request("/message?sessionId=invalid-session", {
        method: "POST",
      });
      expect(res.status).toBe(401);

      const json = await res.json();
      expect(json.error).toBe("Unauthorized");
    });

    it("rejects unauthorized requests with wrong Bearer token", async () => {
      const res = await app.request("/message?sessionId=invalid-session", {
        method: "POST",
        headers: {
          Authorization: "Bearer wrong-token",
        },
      });
      expect(res.status).toBe(401);
    });

    it("accepts request with valid Authorization header", async () => {
      const res = await app.request("/message?sessionId=non-existent-session-id", {
        method: "POST",
        headers: {
          Authorization: "Bearer test-secret-key-12345",
        },
      });
      // Session not found (404), which means authentication succeeded and reached the route handler!
      expect(res.status).toBe(404);
    });

    it("accepts request with valid apiKey query parameter", async () => {
      const res = await app.request("/message?sessionId=non-existent-session-id&apiKey=test-secret-key-12345", {
        method: "POST",
      });
      expect(res.status).toBe(404);
    });

    // Cleanup env
    process.env.MCP_API_KEY = originalApiKey;
    process.env.NODE_ENV = originalNodeEnv;
  });

  describe("Telegram Webhooks Route", () => {
    const testChatId = `test-chat-${Date.now()}`;

    it("handles /start command and upserts active subscriber in Neon DB", async () => {
      const payload = {
        update_id: 10001,
        message: {
          message_id: 1,
          from: {
            id: 99999,
            is_bot: false,
            first_name: "Research",
            username: "tester_scholar",
          },
          chat: {
            id: Number(testChatId.replace(/\D/g, "").slice(0, 8)) || 12345678,
            type: "private",
            first_name: "Research",
            username: "tester_scholar",
          },
          text: "/start",
          date: Math.floor(Date.now() / 1000),
        },
      };

      const res = await app.request("/webhooks/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.action).toBe("subscribed");
      expect(json.subscriberId).toBeDefined();

      // Verify in DB
      const sub = await prisma.subscriber.findUnique({
        where: { id: json.subscriberId },
      });
      expect(sub).toBeDefined();
      expect(sub?.isActive).toBe(true);
    });

    it("handles /stop command and deactivates subscriber", async () => {
      const numericChatId = 88776655;
      await prisma.subscriber.upsert({
        where: { telegramChatId: String(numericChatId) },
        create: {
          telegramChatId: String(numericChatId),
          username: "active_user",
          isActive: true,
        },
        update: { isActive: true },
      });

      const payload = {
        update_id: 10002,
        message: {
          message_id: 2,
          chat: { id: numericChatId, type: "private" },
          text: "/stop",
          date: Math.floor(Date.now() / 1000),
        },
      };

      const res = await app.request("/webhooks/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.action).toBe("unsubscribed");

      const updated = await prisma.subscriber.findUnique({
        where: { telegramChatId: String(numericChatId) },
      });
      expect(updated?.isActive).toBe(false);
    });

    it("handles /help command", async () => {
      const payload = {
        update_id: 10003,
        message: {
          message_id: 3,
          chat: { id: 11223344, type: "private" },
          text: "/help",
          date: Math.floor(Date.now() / 1000),
        },
      };

      const res = await app.request("/webhooks/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.action).toBe("help");
    });
  });
});
