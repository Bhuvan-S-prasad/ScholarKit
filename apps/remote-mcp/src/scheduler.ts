import {
  evaluateScheduledQueue,
  formatBriefingForTelegramHtml,
  chunkTelegramMessage,
  sendTelegramChunks,
} from "@scholarkit/core";
import { prisma } from "@scholarkit/db";

export function startBackgroundScheduler(intervalMs = 60000) {
  console.log(`[remote-mcp:scheduler] Starting background queue scheduler (polling every ${intervalMs / 1000}s)...`);

  let isRunning = false;

  const pollQueue = async () => {
    if (isRunning) return;
    isRunning = true;

    try {
      const scheduledBriefings = await prisma.briefing.findMany({
        where: { status: "scheduled" },
        include: { sections: { orderBy: { order: "asc" } } },
      });

      const { due, upcoming } = evaluateScheduledQueue(scheduledBriefings, new Date());

      if (due.length === 0) {
        if (upcoming.length > 0) {
          console.log(`[remote-mcp:scheduler] ${upcoming.length} briefing(s) upcoming in queue. None due yet.`);
        }
        return;
      }

      console.log(`[remote-mcp:scheduler] Found ${due.length} due briefing(s) to dispatch!`);

      const botToken = process.env.TELEGRAM_BOT_TOKEN;
      const targetChatId = process.env.TELEGRAM_CHAT_ID;

      if (!botToken || botToken.includes("123456789") || !targetChatId) {
        console.warn("[remote-mcp:scheduler] Valid TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID required to dispatch queue.");
        return;
      }

      for (const b of due) {
        console.log(`[remote-mcp:scheduler] Dispatching Briefing #${b.issueNumber || "—"} "${b.title}"...`);

        await prisma.briefing.update({
          where: { id: b.id },
          data: { status: "sending" },
        });

        const html = formatBriefingForTelegramHtml({
          title: b.title,
          issueNumber: b.issueNumber || undefined,
          contentType: b.contentType,
          status: "sending",
          target: b.target,
          sections: b.sections.map((s) => ({
            title: s.title,
            content: s.content,
            order: s.order,
            sectionType: s.sectionType as any,
            paperReferences: s.paperReferences,
          })),
        });

        const chunks = chunkTelegramMessage(html, targetChatId, 4096);
        const result = await sendTelegramChunks(botToken, chunks, 1000);

        await prisma.deliveryLog.create({
          data: {
            briefingId: b.id,
            telegramChatId: targetChatId,
            status: "sent",
            sentAt: new Date(),
          },
        });

        const updated = await prisma.briefing.update({
          where: { id: b.id },
          data: { status: "sent", sentAt: new Date() },
        });

        console.log(
          `[remote-mcp:scheduler] Successfully delivered Briefing #${updated.issueNumber || "—"} (${result.successfulChunks}/${result.totalChunks} chunks)`
        );
      }
    } catch (err) {
      console.error("[remote-mcp:scheduler:error]", (err as Error).message);
    } finally {
      isRunning = false;
    }
  };

  // Run initial poll shortly after startup
  const initialTimeout = setTimeout(pollQueue, 3000);
  const timer = setInterval(pollQueue, intervalMs);

  return {
    stop: () => {
      clearTimeout(initialTimeout);
      clearInterval(timer);
      console.log("[remote-mcp:scheduler] Background scheduler stopped.");
    },
  };
}
