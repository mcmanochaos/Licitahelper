import crypto from "node:crypto";
import type {
  NotificationChannel,
  NotificationEvent,
  NotificationSendResult,
} from "./types";

function getWebhookConfig() {
  const url = process.env.ALERT_WEBHOOK_URL?.trim();
  const secret = process.env.ALERT_WEBHOOK_SECRET?.trim() ?? "";
  return url ? { url, secret } : null;
}

export const webhookChannel: NotificationChannel = {
  id: "WEBHOOK",
  isConfigured: () => Boolean(getWebhookConfig()),
  async send(event: NotificationEvent): Promise<NotificationSendResult> {
    const cfg = getWebhookConfig();
    if (!cfg) {
      return {
        canal: "WEBHOOK",
        ok: true,
        skipped: true,
        error: "ALERT_WEBHOOK_URL não configurado",
      };
    }

    try {
      const body = JSON.stringify({
        event: event.tipo,
        titulo: event.titulo,
        mensagem: event.mensagem,
        linkInterno: event.linkInterno ?? null,
        licitacaoId: event.licitacaoId ?? null,
        chaveDedup: event.chaveDedup,
        timestamp: new Date().toISOString(),
      });

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (cfg.secret) {
        headers["x-licitahelper-signature"] = crypto
          .createHmac("sha256", cfg.secret)
          .update(body)
          .digest("hex");
      }

      const res = await fetch(cfg.url, {
        method: "POST",
        headers,
        body,
      });

      if (!res.ok) {
        return {
          canal: "WEBHOOK",
          ok: false,
          error: `Webhook respondeu HTTP ${res.status}`,
        };
      }

      return { canal: "WEBHOOK", ok: true };
    } catch (err) {
      return {
        canal: "WEBHOOK",
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },
};
