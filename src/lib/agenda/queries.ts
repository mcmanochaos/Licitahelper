import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  licitacoes,
  oportunidadeEventos,
  oportunidades,
  type OportunidadeEventoTipo,
  type OportunidadeStatus,
} from "@/db/schema";
import { getOrganizationId } from "@/lib/tenant";

export interface AgendaItem {
  id: string;
  origem: "ABERTURA_LICITACAO" | "EVENTO";
  eventoId: string | null;
  oportunidadeId: string;
  oportunidadeStatus: OportunidadeStatus;
  licitacaoId: string;
  titulo: string;
  tipo: OportunidadeEventoTipo;
  dataHora: string;
  concluido: boolean;
  orgao: string;
  uf: string;
  modalidade: string;
}

const ACTIVE_STATUSES: OportunidadeStatus[] = [
  "TRIAGEM",
  "ANALISE",
  "PROPOSTA",
  "DISPUTA",
];

export async function listAgendaItems(
  options: { includeEncerradas?: boolean } = {},
  organizationId: string = getOrganizationId(),
): Promise<AgendaItem[]> {
  const opCondition = options.includeEncerradas
    ? eq(oportunidades.organizationId, organizationId)
    : and(
        eq(oportunidades.organizationId, organizationId),
        inArray(oportunidades.status, ACTIVE_STATUSES),
      );

  const [aberturaRows, eventoRows] = await Promise.all([
    db
      .select({
        opId: oportunidades.id,
        opStatus: oportunidades.status,
        licId: licitacoes.id,
        orgao: licitacoes.razaoSocialOrgao,
        uf: licitacoes.uf,
        modalidade: licitacoes.modalidade,
        objeto: licitacoes.objeto,
        dataAbertura: licitacoes.dataAberturaProposta,
      })
      .from(oportunidades)
      .innerJoin(licitacoes, eq(oportunidades.licitacaoId, licitacoes.id))
      .where(opCondition),
    db
      .select({
        evId: oportunidadeEventos.id,
        evTitulo: oportunidadeEventos.titulo,
        evTipo: oportunidadeEventos.tipo,
        evDataHora: oportunidadeEventos.dataHora,
        evConcluido: oportunidadeEventos.concluido,
        opId: oportunidades.id,
        opStatus: oportunidades.status,
        licId: licitacoes.id,
        orgao: licitacoes.razaoSocialOrgao,
        uf: licitacoes.uf,
        modalidade: licitacoes.modalidade,
      })
      .from(oportunidadeEventos)
      .innerJoin(
        oportunidades,
        eq(oportunidadeEventos.oportunidadeId, oportunidades.id),
      )
      .innerJoin(licitacoes, eq(oportunidades.licitacaoId, licitacoes.id))
      .where(eq(oportunidades.organizationId, organizationId)),
  ]);

  const items: AgendaItem[] = [];

  for (const row of aberturaRows) {
    if (!row.dataAbertura) continue;
    items.push({
      id: `abertura-${row.opId}`,
      origem: "ABERTURA_LICITACAO",
      eventoId: null,
      oportunidadeId: row.opId,
      oportunidadeStatus: row.opStatus,
      licitacaoId: row.licId,
      titulo: `Abertura de proposta — ${row.objeto.slice(0, 72)}${row.objeto.length > 72 ? "…" : ""}`,
      tipo: "ABERTURA",
      dataHora: row.dataAbertura.toISOString(),
      concluido: false,
      orgao: row.orgao,
      uf: row.uf,
      modalidade: row.modalidade,
    });
  }

  for (const row of eventoRows) {
    items.push({
      id: `evento-${row.evId}`,
      origem: "EVENTO",
      eventoId: row.evId,
      oportunidadeId: row.opId,
      oportunidadeStatus: row.opStatus,
      licitacaoId: row.licId,
      titulo: row.evTitulo,
      tipo: row.evTipo,
      dataHora: row.evDataHora.toISOString(),
      concluido: row.evConcluido,
      orgao: row.orgao,
      uf: row.uf,
      modalidade: row.modalidade,
    });
  }

  items.sort(
    (a, b) => new Date(a.dataHora).getTime() - new Date(b.dataHora).getTime(),
  );

  return items;
}
