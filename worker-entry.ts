// @ts-ignore gerado pelo build do OpenNext (.open-next/worker.js)
import openNextWorker from "./.open-next/worker.js";

interface Env {
  CRON_SECRET?: string;
  [key: string]: unknown;
}

interface ScheduledEventLike {
  cron: string;
}

interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
}

/**
 * Cron Triggers (UTC):
 * - 12:00 / 16:00 / 21:00 = boletim 09h / 13h / 18h em America/Sao_Paulo
 * - :30 de cada hora = monitor PNCP fatiado (rotação de modalidades,
 *   ver src/lib/pncp/free-slice.ts) para caber no plano Free.
 */
async function scheduled(
  event: ScheduledEventLike,
  env: Env,
  ctx: ExecutionContextLike,
): Promise<void> {
  const secret = env.CRON_SECRET;
  if (!secret) return;

  const slotByCron: Record<string, string> = {
    "0 12 * * *": "09H",
    "0 16 * * *": "13H",
    "0 21 * * *": "18H",
  };
  const slot = slotByCron[event.cron];

  const request = slot
    ? new Request("https://licitahelper.internal/api/cron/boletim", {
        method: "POST",
        headers: {
          authorization: `Bearer ${secret}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ slot }),
      })
    : new Request("https://licitahelper.internal/api/cron/sync", {
        method: "POST",
        headers: { authorization: `Bearer ${secret}` },
      });

  ctx.waitUntil(
    Promise.resolve(openNextWorker.fetch(request, env, ctx)).catch((err) => {
      console.error("[cron]", event.cron, err);
    }),
  );
}

export default {
  fetch: openNextWorker.fetch,
  scheduled,
};
