import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  chatMensagens,
  chatMonitoramentos,
  licitacoes,
  oportunidades,
  type ChatMensagem,
  type ChatPortal,
} from "@/db/schema";
import { getOrganizationId } from "@/lib/tenant";

export interface ChatMonitoramentoView {
  id: string;
  oportunidadeId: string;
  licitacaoId: string;
  portal: ChatPortal;
  urlSala: string;
  identificadorExterno: string | null;
  ativo: boolean;
  ultimaVerificacaoAt: string | null;
  orgao: string;
  uf: string;
  modalidade: string;
  objeto: string;
  naoLidas: number;
  criticasNaoLidas: number;
  totalMensagens: number;
  ultimaMensagemEm: string | null;
}

export async function countChatNaoLidas(
  organizationId: string = getOrganizationId(),
): Promise<number> {
  const [{ total }] = await db
    .select({ total: sql<number>`cast(count(*) as integer)` })
    .from(chatMensagens)
    .innerJoin(
      chatMonitoramentos,
      eq(chatMensagens.monitoramentoId, chatMonitoramentos.id),
    )
    .where(
      and(
        eq(chatMonitoramentos.organizationId, organizationId),
        eq(chatMensagens.lida, false),
      ),
    );
  return Number(total ?? 0);
}

export async function listChatMonitoramentos(
  organizationId: string = getOrganizationId(),
): Promise<ChatMonitoramentoView[]> {
  const rows = await db
    .select({
      mon: chatMonitoramentos,
      lic: licitacoes,
      naoLidas: sql<number>`cast(count(${chatMensagens.id}) filter (where ${chatMensagens.lida} = false) as integer)`,
      criticasNaoLidas: sql<number>`cast(count(${chatMensagens.id}) filter (where ${chatMensagens.lida} = false and ${chatMensagens.critica} = true) as integer)`,
      totalMensagens: sql<number>`cast(count(${chatMensagens.id}) as integer)`,
      ultimaMensagemEm: sql<string | null>`cast(max(${chatMensagens.enviadaEm}) as text)`,
    })
    .from(chatMonitoramentos)
    .innerJoin(
      oportunidades,
      eq(chatMonitoramentos.oportunidadeId, oportunidades.id),
    )
    .innerJoin(licitacoes, eq(oportunidades.licitacaoId, licitacoes.id))
    .leftJoin(
      chatMensagens,
      eq(chatMensagens.monitoramentoId, chatMonitoramentos.id),
    )
    .where(eq(chatMonitoramentos.organizationId, organizationId))
    .groupBy(chatMonitoramentos.id, licitacoes.id)
    .orderBy(desc(chatMonitoramentos.createdAt));

  const views: ChatMonitoramentoView[] = rows.map((r) => ({
    id: r.mon.id,
    oportunidadeId: r.mon.oportunidadeId,
    licitacaoId: r.lic.id,
    portal: r.mon.portal,
    urlSala: r.mon.urlSala,
    identificadorExterno: r.mon.identificadorExterno,
    ativo: r.mon.ativo,
    ultimaVerificacaoAt: r.mon.ultimaVerificacaoAt?.toISOString() ?? null,
    orgao: r.lic.razaoSocialOrgao,
    uf: r.lic.uf,
    modalidade: r.lic.modalidade,
    objeto: r.lic.objeto,
    naoLidas: Number(r.naoLidas ?? 0),
    criticasNaoLidas: Number(r.criticasNaoLidas ?? 0),
    totalMensagens: Number(r.totalMensagens ?? 0),
    ultimaMensagemEm: r.ultimaMensagemEm
        ? /^\d+$/.test(r.ultimaMensagemEm)
          ? new Date(Number(r.ultimaMensagemEm)).toISOString()
          : r.ultimaMensagemEm
        : null,
  }));

  // Ordena: críticas não lidas -> não lidas -> última mensagem mais recente
  views.sort((a, b) => {
    if (b.criticasNaoLidas !== a.criticasNaoLidas) {
      return b.criticasNaoLidas - a.criticasNaoLidas;
    }
    if (b.naoLidas !== a.naoLidas) {
      return b.naoLidas - a.naoLidas;
    }
    const ta = a.ultimaMensagemEm ? new Date(a.ultimaMensagemEm).getTime() : 0;
    const tb = b.ultimaMensagemEm ? new Date(b.ultimaMensagemEm).getTime() : 0;
    return tb - ta;
  });

  return views;
}

export async function listMensagensByMonitoramento(
  monitoramentoId: string,
): Promise<ChatMensagem[]> {
  return db
    .select()
    .from(chatMensagens)
    .where(eq(chatMensagens.monitoramentoId, monitoramentoId))
    .orderBy(asc(chatMensagens.enviadaEm), asc(chatMensagens.createdAt));
}
