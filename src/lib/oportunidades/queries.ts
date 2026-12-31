import { and, asc, desc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { ilikeCompat } from "@/lib/db-compat";
import { db, getDbDriver } from "@/db";
import {
  documentos,
  licitacoes,
  oportunidadeDocumentos,
  oportunidadeEventos,
  oportunidadeNotas,
  oportunidades,
  type Oportunidade,
  type OportunidadeDocumentoStatus,
  type OportunidadeEvento,
  type OportunidadeNota,
  type OportunidadePrioridade,
  type OportunidadeStatus,
} from "@/db/schema";
import {
  calcularStatusDocumento,
  type StatusValidadeDocumento,
} from "@/lib/documentos/status";
import {
  calcularScoreGoNoGo,
  type ScoreGoNoGoResult,
} from "@/lib/inteligencia/score";
import { getPerfilEmpresa } from "@/lib/perfil/queries";
import { getOrganizationId } from "@/lib/tenant";

export interface OportunidadeCardData {
  id: string;
  organizationId: string;
  licitacaoId: string;
  status: OportunidadeStatus;
  favorito: boolean;
  prioridade: OportunidadePrioridade;
  valorProposta: string | null;
  motivoPerda: string | null;
  responsavel: string | null;
  ordem: number;
  createdAt: string;
  updatedAt: string;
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
  contadores: {
    notas: number;
    eventos: number;
    checklistTotal: number;
    checklistProntos: number;
  };
  goNoGo?: ScoreGoNoGoResult;
}

export interface ChecklistItemComDocumento {
  id: string;
  oportunidadeId: string;
  documentoId: string | null;
  nomeExigido: string;
  obrigatorio: boolean;
  status: OportunidadeDocumentoStatus;
  documento: {
    id: string;
    nome: string;
    categoria: string;
    dataValidade: string | null;
    statusValidade: StatusValidadeDocumento;
    labelValidade: string;
    detalheValidade: string;
    badgeClass: string;
  } | null;
}

export interface OportunidadeDetalhe extends OportunidadeCardData {
  notas: OportunidadeNota[];
  eventos: OportunidadeEvento[];
  checklist: ChecklistItemComDocumento[];
}

export interface ListOportunidadesFilter {
  q?: string;
  favorito?: boolean;
  prioridade?: OportunidadePrioridade;
  uf?: string;
  includeDescartadas?: boolean;
}

export async function listOportunidades(
  filter: ListOportunidadesFilter = {},
  organizationId: string = getOrganizationId(),
): Promise<OportunidadeCardData[]> {
  const conditions: SQL[] = [eq(oportunidades.organizationId, organizationId)];

  if (!filter.includeDescartadas) {
    conditions.push(
      inArray(oportunidades.status, [
        "TRIAGEM",
        "ANALISE",
        "PROPOSTA",
        "DISPUTA",
        "GANHA",
        "PERDIDA",
      ]),
    );
  }

  if (filter.favorito) {
    conditions.push(eq(oportunidades.favorito, true));
  }

  if (filter.prioridade) {
    conditions.push(eq(oportunidades.prioridade, filter.prioridade));
  }

  if (filter.uf && filter.uf.length === 2) {
    conditions.push(eq(licitacoes.uf, filter.uf.toUpperCase()));
  }

  if (filter.q && filter.q.trim().length > 0) {
    const pattern = `%${filter.q.trim()}%`;
    const searchCond = or(
      ilikeCompat(licitacoes.razaoSocialOrgao, pattern),
      ilikeCompat(licitacoes.objeto, pattern),
      ilikeCompat(licitacoes.numeroControlePNCP, pattern),
      ilikeCompat(oportunidades.responsavel, pattern),
    );
    if (searchCond) conditions.push(searchCond);
  }

  const rows = await db
    .select({
      op: oportunidades,
      lic: licitacoes,
    })
    .from(oportunidades)
    .innerJoin(licitacoes, eq(oportunidades.licitacaoId, licitacoes.id))
    .where(and(...conditions))
    .orderBy(asc(oportunidades.ordem), desc(oportunidades.updatedAt));

  if (rows.length === 0) return [];

  const opIds = rows.map((r) => r.op.id);

  const [notasCount, eventosCount, checklistCounts, perfil, docRows] =
    await Promise.all([
      db
        .select({
          oportunidadeId: oportunidadeNotas.oportunidadeId,
          total: sql<number>`cast(count(*) as integer)`,
        })
        .from(oportunidadeNotas)
        .where(inArray(oportunidadeNotas.oportunidadeId, opIds))
        .groupBy(oportunidadeNotas.oportunidadeId),
      db
        .select({
          oportunidadeId: oportunidadeEventos.oportunidadeId,
          total: sql<number>`cast(count(*) as integer)`,
        })
        .from(oportunidadeEventos)
        .where(inArray(oportunidadeEventos.oportunidadeId, opIds))
        .groupBy(oportunidadeEventos.oportunidadeId),
      db
        .select({
          oportunidadeId: oportunidadeDocumentos.oportunidadeId,
          total: sql<number>`cast(count(*) as integer)`,
          prontos: sql<number>`cast(count(*) filter (where ${oportunidadeDocumentos.status} in ('ANEXADO', 'NAO_APLICAVEL')) as integer)`,
        })
        .from(oportunidadeDocumentos)
        .where(inArray(oportunidadeDocumentos.oportunidadeId, opIds))
        .groupBy(oportunidadeDocumentos.oportunidadeId),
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

  const notasMap = new Map(notasCount.map((n) => [n.oportunidadeId, Number(n.total)]));
  const eventosMap = new Map(
    eventosCount.map((e) => [e.oportunidadeId, Number(e.total)]),
  );
  const checklistMap = new Map(
    checklistCounts.map((c) => [
      c.oportunidadeId,
      { total: Number(c.total), prontos: Number(c.prontos) },
    ]),
  );

  return rows.map(({ op, lic }) => {
    const ck = checklistMap.get(op.id) ?? { total: 0, prontos: 0 };
    return {
      id: op.id,
      organizationId: op.organizationId,
      licitacaoId: op.licitacaoId,
      status: op.status,
      favorito: op.favorito,
      prioridade: op.prioridade,
      valorProposta: op.valorProposta,
      motivoPerda: op.motivoPerda,
      responsavel: op.responsavel,
      ordem: op.ordem,
      createdAt: op.createdAt.toISOString(),
      updatedAt: op.updatedAt.toISOString(),
      licitacao: {
        id: lic.id,
        numeroControlePNCP: lic.numeroControlePNCP,
        razaoSocialOrgao: lic.razaoSocialOrgao,
        uf: lic.uf,
        municipio: lic.municipio,
        modalidade: lic.modalidade,
        objeto: lic.objeto,
        valorEstimado: lic.valorEstimado,
        dataAberturaProposta: lic.dataAberturaProposta?.toISOString() ?? null,
        dataEncerramentoProposta:
          lic.dataEncerramentoProposta?.toISOString() ?? null,
        urlEdital: lic.urlEdital,
      },
      contadores: {
        notas: notasMap.get(op.id) ?? 0,
        eventos: eventosMap.get(op.id) ?? 0,
        checklistTotal: ck.total,
        checklistProntos: ck.prontos,
      },
      goNoGo: calcularScoreGoNoGo(lic, perfil, { vencidos, criticos }, now),
    };
  });
}

export async function getOportunidadeDetalhe(
  id: string,
  organizationId: string = getOrganizationId(),
): Promise<OportunidadeDetalhe | null> {
  const [row] = await db
    .select({ op: oportunidades, lic: licitacoes })
    .from(oportunidades)
    .innerJoin(licitacoes, eq(oportunidades.licitacaoId, licitacoes.id))
    .where(
      and(
        eq(oportunidades.id, id),
        eq(oportunidades.organizationId, organizationId),
      ),
    )
    .limit(1);

  if (!row) return null;

  const [notas, eventos, checklistRows] = await Promise.all([
    db
      .select()
      .from(oportunidadeNotas)
      .where(eq(oportunidadeNotas.oportunidadeId, id))
      .orderBy(desc(oportunidadeNotas.createdAt)),
    db
      .select()
      .from(oportunidadeEventos)
      .where(eq(oportunidadeEventos.oportunidadeId, id))
      .orderBy(asc(oportunidadeEventos.dataHora)),
    db
      .select({
        item: oportunidadeDocumentos,
        doc: documentos,
      })
      .from(oportunidadeDocumentos)
      .leftJoin(documentos, eq(oportunidadeDocumentos.documentoId, documentos.id))
      .where(eq(oportunidadeDocumentos.oportunidadeId, id))
      .orderBy(asc(oportunidadeDocumentos.createdAt)),
  ]);

  const checklist: ChecklistItemComDocumento[] = checklistRows.map(
    ({ item, doc }) => {
      if (!doc) {
        return {
          id: item.id,
          oportunidadeId: item.oportunidadeId,
          documentoId: null,
          nomeExigido: item.nomeExigido,
          obrigatorio: item.obrigatorio,
          status: item.status,
          documento: null,
        };
      }
      const statusInfo = calcularStatusDocumento(doc.dataValidade);
      return {
        id: item.id,
        oportunidadeId: item.oportunidadeId,
        documentoId: item.documentoId,
        nomeExigido: item.nomeExigido,
        obrigatorio: item.obrigatorio,
        status: item.status,
        documento: {
          id: doc.id,
          nome: doc.nome,
          categoria: doc.categoria,
          dataValidade: doc.dataValidade,
          statusValidade: statusInfo.status,
          labelValidade: statusInfo.label,
          detalheValidade: statusInfo.detalhe,
          badgeClass: statusInfo.badgeClass,
        },
      };
    },
  );

  const prontos = checklist.filter(
    (c) => c.status === "ANEXADO" || c.status === "NAO_APLICAVEL",
  ).length;

  return {
    id: row.op.id,
    organizationId: row.op.organizationId,
    licitacaoId: row.op.licitacaoId,
    status: row.op.status,
    favorito: row.op.favorito,
    prioridade: row.op.prioridade,
    valorProposta: row.op.valorProposta,
    motivoPerda: row.op.motivoPerda,
    responsavel: row.op.responsavel,
    ordem: row.op.ordem,
    createdAt: row.op.createdAt.toISOString(),
    updatedAt: row.op.updatedAt.toISOString(),
    licitacao: {
      id: row.lic.id,
      numeroControlePNCP: row.lic.numeroControlePNCP,
      razaoSocialOrgao: row.lic.razaoSocialOrgao,
      uf: row.lic.uf,
      municipio: row.lic.municipio,
      modalidade: row.lic.modalidade,
      objeto: row.lic.objeto,
      valorEstimado: row.lic.valorEstimado,
      dataAberturaProposta: row.lic.dataAberturaProposta?.toISOString() ?? null,
      dataEncerramentoProposta:
        row.lic.dataEncerramentoProposta?.toISOString() ?? null,
      urlEdital: row.lic.urlEdital,
    },
    contadores: {
      notas: notas.length,
      eventos: eventos.length,
      checklistTotal: checklist.length,
      checklistProntos: prontos,
    },
    notas,
    eventos,
    checklist,
  };
}

export async function ensureOportunidade(
  input: {
    licitacaoId: string;
    status?: OportunidadeStatus;
    favorito?: boolean;
    prioridade?: OportunidadePrioridade;
    responsavel?: string | null;
  },
  organizationId: string = getOrganizationId(),
): Promise<Oportunidade> {
  const [existing] = await db
    .select()
    .from(oportunidades)
    .where(
      and(
        eq(oportunidades.organizationId, organizationId),
        eq(oportunidades.licitacaoId, input.licitacaoId),
      ),
    )
    .limit(1);

  if (existing) {
    const updates: Partial<typeof oportunidades.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.favorito !== undefined) updates.favorito = input.favorito;
    if (input.status !== undefined) updates.status = input.status;
    if (input.prioridade !== undefined) updates.prioridade = input.prioridade;
    if (input.responsavel !== undefined) updates.responsavel = input.responsavel;

    const [updated] = await db
      .update(oportunidades)
      .set(updates)
      .where(eq(oportunidades.id, existing.id))
      .returning();
    return updated;
  }

  const targetStatus = input.status ?? "TRIAGEM";
  const [{ maxOrdem }] = await db
    .select({ maxOrdem: sql<number>`cast(coalesce(max(${oportunidades.ordem}), -1) as integer)` })
    .from(oportunidades)
    .where(
      and(
        eq(oportunidades.organizationId, organizationId),
        eq(oportunidades.status, targetStatus),
      ),
    );

  const [created] = await db
    .insert(oportunidades)
    .values({
      organizationId,
      licitacaoId: input.licitacaoId,
      status: targetStatus,
      favorito: input.favorito ?? false,
      prioridade: input.prioridade ?? "MEDIA",
      responsavel: input.responsavel ?? null,
      ordem: Number(maxOrdem) + 1,
    })
    .returning();

  return created;
}

export async function reorderOportunidades(
  payload: {
    oportunidadeId: string;
    targetStatus: OportunidadeStatus;
    motivoPerda?: string | null;
    columns: { status: OportunidadeStatus; orderedIds: string[] }[];
  },
  organizationId: string = getOrganizationId(),
): Promise<void> {
  const executar = async (tx: typeof db) => {
    const now = new Date();
    const shouldSaveMotivo =
      payload.targetStatus === "PERDIDA" || payload.targetStatus === "DESCARTADA";

    for (const column of payload.columns) {
      for (let index = 0; index < column.orderedIds.length; index++) {
        const cardId = column.orderedIds[index];
        const setValues: Partial<typeof oportunidades.$inferInsert> = {
          status: column.status,
          ordem: index,
          updatedAt: now,
        };

        if (
          cardId === payload.oportunidadeId &&
          shouldSaveMotivo &&
          payload.motivoPerda !== undefined
        ) {
          setValues.motivoPerda = payload.motivoPerda;
        }

        await tx
          .update(oportunidades)
          .set(setValues)
          .where(
            and(
              eq(oportunidades.id, cardId),
              eq(oportunidades.organizationId, organizationId),
            ),
          );
      }
    }
  };
  // D1 não tem transação interativa: updates sequenciais (idempotentes).
  if (getDbDriver() === "d1") {
    await executar(db);
  } else {
    await db.transaction(async (tx) => executar(tx as unknown as typeof db));
  }
}
