import type { CanalNotificacao } from "@/db/schema";
import { emailChannel } from "./email";
import { inAppChannel } from "./inApp";
import { telegramChannel } from "./telegram";
import type {
  ChannelStatus,
  NotificationChannel,
  NotificationEvent,
  NotificationSendResult,
} from "./types";
import { webhookChannel } from "./webhook";

const CHANNELS = new Map<CanalNotificacao, NotificationChannel>([
  ["IN_APP", inAppChannel],
  ["EMAIL", emailChannel],
  ["TELEGRAM", telegramChannel],
  ["WEBHOOK", webhookChannel],
]);

export function getNotificationChannelsStatus(): ChannelStatus[] {
  return [
    {
      id: "IN_APP",
      label: "In-App (Sininho)",
      configured: inAppChannel.isConfigured(),
      hint: "Sempre ativo (banco local)",
    },
    {
      id: "EMAIL",
      label: "E-mail (Resend)",
      configured: emailChannel.isConfigured(),
      hint: "RESEND_API_KEY, EMAIL_FROM, EMAIL_TO",
    },
    {
      id: "TELEGRAM",
      label: "Telegram Bot",
      configured: telegramChannel.isConfigured(),
      hint: "TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID",
    },
    {
      id: "WEBHOOK",
      label: "Webhook (WhatsApp/n8n)",
      configured: webhookChannel.isConfigured(),
      hint: "ALERT_WEBHOOK_URL (+ ALERT_WEBHOOK_SECRET)",
    },
  ];
}

/**
 * Despacha um evento pelos canais selecionados.
 * Quando IN_APP está incluído, canais externos só são disparados se a
 * notificação for nova (respeitando chaveDedup para evitar spam).
 */
export async function dispatchNotification(
  event: NotificationEvent,
  canais: CanalNotificacao[] = ["IN_APP"],
): Promise<{ createdInApp: boolean; results: NotificationSendResult[] }> {
  const unique = Array.from(new Set(canais));
  const results: NotificationSendResult[] = [];
  let createdInApp = false;

  const hasInApp = unique.includes("IN_APP");
  if (hasInApp) {
    const res = await inAppChannel.send(event);
    results.push(res);
    createdInApp = Boolean(res.created);
    if (!createdInApp) {
      // Já disparado antes (dedup) -> não reenvia em canais externos
      return { createdInApp: false, results };
    }
  }

  for (const canalId of unique) {
    if (canalId === "IN_APP") continue;
    const channel = CHANNELS.get(canalId);
    if (!channel) continue;
    const res = await channel.send(event);
    results.push(res);
  }

  return { createdInApp, results };
}
