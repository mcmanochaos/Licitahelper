import type {
  NotificationChannel,
  NotificationEvent,
  NotificationSendResult,
} from "./types";

function getTelegramConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  return token && chatId ? { token, chatId } : null;
}

export const telegramChannel: NotificationChannel = {
  id: "TELEGRAM",
  isConfigured: () => Boolean(getTelegramConfig()),
  async send(event: NotificationEvent): Promise<NotificationSendResult> {
    const cfg = getTelegramConfig();
    if (!cfg) {
      return {
        canal: "TELEGRAM",
        ok: true,
        skipped: true,
        error: "TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID não configurados",
      };
    }

    try {
      const text = [
        `*${event.titulo}*`,
        event.mensagem,
        event.linkInterno ? `\n🔗 ${event.linkInterno}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      const res = await fetch(
        `https://api.telegram.org/bot${cfg.token}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: cfg.chatId,
            text,
            parse_mode: "Markdown",
          }),
        },
      );

      if (!res.ok) {
        return {
          canal: "TELEGRAM",
          ok: false,
          error: `Telegram respondeu HTTP ${res.status}`,
        };
      }

      return { canal: "TELEGRAM", ok: true };
    } catch (err) {
      return {
        canal: "TELEGRAM",
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },
};
