import type {
  NotificationChannel,
  NotificationEvent,
  NotificationSendResult,
} from "./types";

function getResendConfig() {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  const to = process.env.EMAIL_TO?.trim();
  return apiKey && from && to ? { apiKey, from, to } : null;
}

export const emailChannel: NotificationChannel = {
  id: "EMAIL",
  isConfigured: () => Boolean(getResendConfig()),
  async send(event: NotificationEvent): Promise<NotificationSendResult> {
    const cfg = getResendConfig();
    if (!cfg) {
      console.log("[email:dev-fallback]", {
        tipo: event.tipo,
        titulo: event.titulo,
        mensagem: event.mensagem,
        chaveDedup: event.chaveDedup,
      });
      return {
        canal: "EMAIL",
        ok: true,
        skipped: true,
        error: "RESEND_API_KEY / EMAIL_FROM / EMAIL_TO não configurados",
      };
    }

    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: cfg.from,
          to: [cfg.to],
          subject: `[LicitaHelper] ${event.titulo}`,
          text: `${event.titulo}\n\n${event.mensagem}${
            event.linkInterno ? `\n\nLink: ${event.linkInterno}` : ""
          }`,
        }),
      });

      if (!res.ok) {
        return {
          canal: "EMAIL",
          ok: false,
          error: `Resend respondeu HTTP ${res.status}`,
        };
      }

      return { canal: "EMAIL", ok: true };
    } catch (err) {
      return {
        canal: "EMAIL",
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },
};
