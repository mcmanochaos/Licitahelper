import { db } from "@/db";
import { notificacoes } from "@/db/schema";
import type {
  NotificationChannel,
  NotificationEvent,
  NotificationSendResult,
} from "./types";

export const inAppChannel: NotificationChannel = {
  id: "IN_APP",
  isConfigured: () => true,
  async send(event: NotificationEvent): Promise<NotificationSendResult> {
    try {
      const inserted = await db
        .insert(notificacoes)
        .values({
          organizationId: event.organizationId,
          tipo: event.tipo,
          titulo: event.titulo,
          mensagem: event.mensagem,
          linkInterno: event.linkInterno ?? null,
          licitacaoId: event.licitacaoId ?? null,
          lida: false,
          chaveDedup: event.chaveDedup,
        })
        .onConflictDoNothing({ target: notificacoes.chaveDedup })
        .returning({ id: notificacoes.id });

      return {
        canal: "IN_APP",
        ok: true,
        created: inserted.length > 0,
      };
    } catch (err) {
      return {
        canal: "IN_APP",
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },
};
