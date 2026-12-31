import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  alertasRegras,
  boletimItens,
  boletins,
  documentos,
  licitacoes,
  oportunidades,
  type Boletim,
  type BoletimSlot,
  type OportunidadeStatus,
} from "@/db/schema";
import { calcularStatusDocumento } from "@/lib/documentos/status";
import {
  calcularScoreGoNoGo,
  type ScoreGoNoGoResult,
} from "@/lib/inteligencia/score";
import { getPerfilEmpresa } from "@/lib/perfil/queries";
import { getOrganizationId } from "@/lib/tenant";

export interface BoletimItemView {
  id: string;
  boletimId: string;
  boletimSlot: BoletimSlot;
  boletimData: string;
  licitacaoId: string;
  lido: boolean;
  descartado: boolean;
  regraNome: string | null;
  familia: string | null;
  motivos: string[];
  relevancia: number;
  licitacao: {
    id: string;
    numeroControlePNCP: string;
    razaoSocialOrgao: string;
    uf: string;
    municipio: string | null;
    modalidade: string;
    objeto: string;
    valorEstimado: string | null;
    dataAberturaProposta: string | null;
    dataEncerramentoProposta: string | null;
    urlEdital: string | null;
  };
  oportunidadeId: string | null;
  oportunidadeStatus: OportunidadeStatus | null;
  oportunidadeFavorito: boolean;
  goNoGo: ScoreGoNoGoResult;
}

export async function countBoletimNaoLidos(
  organizationId: string = getOrganizationId(),
): Promise<number> {
  const [{ total }] = await db
    .select({ total: sql<number>`cast(count(*) as integer)` })
    .from(boletimItens)
    .innerJoin(boletins, eq(boletimItens.boletimId, boletins.id))
    .where(
      and(
        eq(boletins.organizationId, organizationId),
        eq(boletimItens.lido, false),
        eq(boletimItens.descartado, false),
      ),
    );
  return Number(total ?? 0);
}

export async function listBoletinsResumo(
  organizationId: string = getOrganizationId(),
): Promise<(Boletim & { naoLidas: number })[]> {
  const rows = await db
    .select({
      boletim: boletins,
      naoLidas: sql<number>`cast(count(*) filter (where ${boletimItens.lido} = false and ${boletimItens.descartado} = false) as integer)`,
    })
    .from(boletins)
    .leftJoin(boletimItens, eq(boletimItens.boletimId, boletins.id))
    .where(eq(boletins.organizationId, organizationId))
    .groupBy(boletins.id)
    .orderBy(desc(boletins.createdAt))
    .limit(30);

  return rows.map((r) => ({
    ...r.boletim,
    naoLidas: Number(r.naoLidas ?? 0),
  }));
}

export async function listBoletimItens(
  options: {
    boletimId?: string;
    slot?: BoletimSlot;
    includeDescartados?: boolean;
    limit?: number;
  } = {},
  organizationId: string = getOrganizationId(),
): Promise<BoletimItemView[]> {
  const conditions = [eq(boletins.organizationId, organizationId)];
  if (options.boletimId) {
    conditions.push(eq(boletimItens.boletimId, options.boletimId));
  }
  if (options.slot) {
    conditions.push(eq(boletins.slot, options.slot));
  }
  if (!options.includeDescartados) {
    conditions.push(eq(boletimItens.descartado, false));
  }

  const [rows, perfil, docRows] = await Promise.all([
    db
      .select({
        item: boletimItens,
        boletim: boletins,
        lic: licitacoes,
        opId: oportunidades.id,
        opStatus: oportunidades.status,
        opFav: oportunidades.favorito,
        regraNome: alertasRegras.nome,
      })
      .from(boletimItens)
      .innerJoin(boletins, eq(boletimItens.boletimId, boletins.id))
      .innerJoin(licitacoes, eq(boletimItens.licitacaoId, licitacoes.id))
      .leftJoin(
        oportunidades,
        and(
          eq(oportunidades.licitacaoId, licitacoes.id),
          eq(oportunidades.organizationId, organizationId),
        ),
      )
      .leftJoin(alertasRegras, eq(boletimItens.regraAlertaId, alertasRegras.id))
      .where(and(...conditions))
      .orderBy(
        boletimItens.lido,
        desc(boletins.createdAt),
        desc(boletimItens.createdAt),
      )
      .limit(options.limit ?? 100),
    getPerfilEmpresa(organizationId),
    db
      .select({ dataValidade: documentos.dataValidade })
      .from(documentos)
      .where(eq(documentos.organizationId, organizationId)),
  ]);

  let vencidos = 0;
  let criticos = 0;
  const now = new Date();
  for (const d of docRows) {
    const st = calcularStatusDocumento(d.dataValidade, now);
    if (st.status === "VENCIDO") vencidos += 1;
    if (st.status === "CRITICO") criticos += 1;
  }

  return rows.map((r) => ({
    id: r.item.id,
    boletimId: r.item.boletimId,
    boletimSlot: r.boletim.slot,
    boletimData: r.boletim.dataReferencia,
    licitacaoId: r.item.licitacaoId,
    lido: r.item.lido,
    descartado: r.item.descartado,
    regraNome: r.regraNome ?? null,
    familia: r.item.familia,
    motivos: r.item.motivos ?? [],
    relevancia: r.item.relevancia,
    licitacao: {
      id: r.lic.id,
      numeroControlePNCP: r.lic.numeroControlePNCP,
      razaoSocialOrgao: r.lic.razaoSocialOrgao,
      uf: r.lic.uf,
      municipio: r.lic.municipio,
      modalidade: r.lic.modalidade,
      objeto: r.lic.objeto,
      valorEstimado: r.lic.valorEstimado,
      dataAberturaProposta: r.lic.dataAberturaProposta?.toISOString() ?? null,
      dataEncerramentoProposta:
        r.lic.dataEncerramentoProposta?.toISOString() ?? null,
      urlEdital: r.lic.urlEdital,
    },
    oportunidadeId: r.opId ?? null,
    oportunidadeStatus: r.opStatus ?? null,
    oportunidadeFavorito: r.opFav ?? false,
    goNoGo: calcularScoreGoNoGo(r.lic, perfil, { vencidos, criticos }, now),
  }));
}
