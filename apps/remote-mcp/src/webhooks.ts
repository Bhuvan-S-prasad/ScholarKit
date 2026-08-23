import { Hono } from "hono";
import { prisma } from "@scholarkit/db";

export const webhookRoutes = new Hono();

interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    from?: {
      id: number;
      is_bot: boolean;
      first_name?: string;
      last_name?: string;
      username?: string;
    };
    chat: {
      id: number;
      type: string;
      title?: string;
      username?: string;
      first_name?: string;
    };
    text?: string;
    date: number;
  };
}

async function sendTelegramReply(botToken: string, chatId: number | string, text: string) {
  if (process.env.NODE_ENV === "test" || !botToken || botToken.includes("123456789")) {
    return;
  }
  try {
    const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
      }),
      signal: controller.signal,
    }).finally(() => clearTimeout(timeout));
  } catch (err) {
    console.error("[telegram-webhook:reply-error]", (err as Error).message);
  }
}

webhookRoutes.post("/telegram", async (c) => {
  try {
    const update: TelegramUpdate = await c.req.json();
    const msg = update.message;

    if (!msg || !msg.text) {
      return c.json({ ok: true });
    }

    const chatId = msg.chat.id.toString();
    const username = msg.from?.username || msg.chat.username || null;
    const firstName = msg.from?.first_name || msg.chat.first_name || null;
    const text = msg.text.trim();
    const botToken = process.env.TELEGRAM_BOT_TOKEN;

    if (text.startsWith("/start")) {
      // Upsert subscriber
      const sub = await prisma.subscriber.upsert({
        where: { telegramChatId: chatId },
        create: {
          telegramChatId: chatId,
          username,
          firstName,
          isActive: true,
        },
        update: {
          username,
          firstName,
          isActive: true,
        },
      });

      if (botToken && !botToken.includes("123456789")) {
        const welcomeText = `🎓 <b>Welcome to ScholarKit Research Briefings!</b>\n\nYou are now subscribed to receive automated, high-signal research digests and literature synthesis updates.\n\nType <code>/help</code> for available commands.`;
        await sendTelegramReply(botToken, chatId, welcomeText);
      }

      return c.json({ ok: true, action: "subscribed", subscriberId: sub.id });
    }

    if (text.startsWith("/stop") || text.startsWith("/unsubscribe")) {
      await prisma.subscriber.updateMany({
        where: { telegramChatId: chatId },
        data: { isActive: false },
      });

      if (botToken && !botToken.includes("123456789")) {
        await sendTelegramReply(
          botToken,
          chatId,
          "👋 You have been unsubscribed from ScholarKit Research Briefings. Send <code>/start</code> anytime to re-subscribe."
        );
      }

      return c.json({ ok: true, action: "unsubscribed" });
    }

    if (text.startsWith("/status")) {
      const sub = await prisma.subscriber.findUnique({
        where: { telegramChatId: chatId },
      });

      const statusText = sub && sub.isActive
        ? `✅ <b>Subscription Status: Active</b>\n\nYou will receive upcoming Research Briefings directly in this chat.`
        : `⚠️ <b>Subscription Status: Inactive</b>\n\nSend <code>/start</code> to activate your subscription.`;

      if (botToken && !botToken.includes("123456789")) {
        await sendTelegramReply(botToken, chatId, statusText);
      }

      return c.json({ ok: true, isActive: sub?.isActive ?? false });
    }

    if (text.startsWith("/help")) {
      const helpText = `📚 <b>ScholarKit Telegram Bot Commands</b>\n\n• <code>/start</code> — Subscribe to research briefings\n• <code>/status</code> — Check your current subscription status\n• <code>/stop</code> — Unsubscribe from briefings\n• <code>/help</code> — Show this help menu`;

      if (botToken && !botToken.includes("123456789")) {
        await sendTelegramReply(botToken, chatId, helpText);
      }

      return c.json({ ok: true, action: "help" });
    }

    return c.json({ ok: true });
  } catch (err) {
    console.error("[telegram-webhook:error]", (err as Error).message);
    return c.json({ error: (err as Error).message }, 500);
  }
});
