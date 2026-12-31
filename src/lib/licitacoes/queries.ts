import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  lte,
  not,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { ilikeCompat } from "@/lib/db-compat";
import { db } from "@/db";
import {
  documentos,
  filtrosSalvos,
  itensLicitacao,
  licitacoes,
  oportunidades,
  type FiltroSalvo,
  type ItemLicitacao,
  type Licitacao,
  type OportunidadeStatus,
} from "@/db/schema";
import { calcularStatusDocumento } from "@/lib/documentos/status";
import {
  calcularScoreGoNoGo,
  type ScoreGoNoGoResult,
} from "@/lib/inteligencia/score";
import { getPerfilEmpresa } from "@/lib/perfil/queries";
import { getOrganizationId } from "@/lib/tenant";
import {
  extractInlineTerms,
  type LicitacaoSearchFilters,
} from "./search-params";

export interface LicitacaoComOportunidade extends Licitacao {
  oportunidadeId: string | null;
  oportunidadeStatus: OportunidadeStatus | null;
  oportunidadeFavorito: boolean;
  goNoGo: ScoreGoNoGoResult;
}

async function loadScoreContext(organizationId: string) {
  const [perfil, docRows] = await Promise.all([
    getPerfilEmpresa(organizationId),
    db
      .select({ dataValidade: documentos.dataValidade })
      .from(documentos)
      .where(eq(documentos.organizationId, organizationId)),
  ]);

  let vencidos = 0;
  let criticos = 0;
  const now = new Date();
  for (const row of docRows) {
    const st = calcularStatusDocumento(row.dataValidade, now);
    if (st.status === "VENCIDO") vencidos += 1;
    if (st.status === "CRITICO") criticos += 1;
  }

  return { perfil, saudeCofre: { vencidos, criticos }, now };
}

export interface SearchLicitacoesResult {
  items: LicitacaoComOportunidade[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function isValidUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    id,
  );
}

export async function searchLicitacoes(
  filters: LicitacaoSearchFilters,
  organizationId: string = getOrganizationId(),
  extraSynonyms: string[] = [],
): Promise<SearchLicitacoesResult> {
  const conditions: SQL[] = [];

  const { includeTerms, excludeTerms } = extractInlineTerms(
    filters.q,
    filters.exclude,
  );

  if (includeTerms.length > 0 && extraSynonyms.length > 0) {
    const allOrTerms = [...includeTerms, ...extraSynonyms];
    const groupOrs = allOrTerms.map((term) => {
      const pattern = `%${term}%`;
      return or(
        ilikeCompat(licitacoes.objeto, pattern),
        ilikeCompat(licitacoes.razaoSocialOrgao, pattern),
        ilikeCompat(licitacoes.municipio, pattern),
        ilikeCompat(licitacoes.numeroControlePNCP, pattern),
      );
    });
    const combined = or(...groupOrs.filter((c): c is SQL => Boolean(c)));
    if (combined) conditions.push(combined);
  } else {
    for (const term of includeTerms) {
      const pattern = `%${term}%`;
      const cond = or(
        ilikeCompat(licitacoes.objeto, pattern),
        ilikeCompat(licitacoes.razaoSocialOrgao, pattern),
        ilikeCompat(licitacoes.municipio, pattern),
        ilikeCompat(licitacoes.numeroControlePNCP, pattern),
      );
      if (cond) conditions.push(cond);
    }
  }

  for (const term of excludeTerms) {
    const pattern = `%${term}%`;
    conditions.push(not(ilikeCompat(licitacoes.objeto, pattern)));
  }

  if (filters.ufs.length > 0) {
    conditions.push(inArray(licitacoes.uf, filters.ufs));
  }

  if (filters.modalidades.length > 0) {
    conditions.push(inArray(licitacoes.modalidade, filters.modalidades));
  }

  if (filters.aberturaDe) {
    const startDate = new Date(`${filters.aberturaDe}T00:00:00.000Z`);
    if (!Number.isNaN(startDate.getTime())) {
      conditions.push(gte(licitacoes.dataAberturaProposta, startDate));
    }
  }

  if (filters.aberturaAte) {
    const endDate = new Date(`${filters.aberturaAte}T23:59:59.999Z`);
    if (!Number.isNaN(endDate.getTime())) {
      conditions.push(lte(licitacoes.dataAberturaProposta, endDate));
    }
  }

  if (filters.valorMin !== undefined) {
    conditions.push(
      sql`cast(${licitacoes.valorEstimado} as numeric) >= ${filters.valorMin}`,
    );
  }

  if (filters.valorMax !== undefined) {
    conditions.push(
      sql`cast(${licitacoes.valorEstimado} as numeric) <= ${filters.valorMax}`,
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  let orderByClauses: SQL[];
  switch (filters.sort) {
    case "recentes":
      orderByClauses = [
        sql`${licitacoes.dataPublicacao} DESC NULLS LAST`,
        desc(licitacoes.createdAt),
      ];
      break;
    case "maior_valor":
      orderByClauses = [
        sql`cast(${licitacoes.valorEstimado} as numeric) DESC NULLS LAST`,
        asc(licitacoes.dataEncerramentoProposta),
      ];
      break;
    case "menor_valor":
      orderByClauses = [
        sql`cast(${licitacoes.valorEstimado} as numeric) ASC NULLS LAST`,
        asc(licitacoes.dataEncerramentoProposta),
      ];
      break;
    case "prazo":
    default:
      orderByClauses = [
        sql`${licitacoes.dataEncerramentoProposta} ASC NULLS LAST`,
        desc(licitacoes.dataPublicacao),
      ];
      break;
  }

  const [{ count }] = await db
    .select({ count: sql<number>`cast(count(*) as integer)` })
    .from(licitacoes)
    .where(whereClause);

  const offset = (filters.page - 1) * filters.pageSize;

  const [rows, scoreCtx] = await Promise.all([
    db
      .select({
        licitacao: licitacoes,
        oportunidadeId: oportunidades.id,
        oportunidadeStatus: oportunidades.status,
        oportunidadeFavorito: oportunidades.favorito,
      })
      .from(licitacoes)
      .leftJoin(
        oportunidades,
        and(
          eq(oportunidades.licitacaoId, licitacoes.id),
          eq(oportunidades.organizationId, organizationId),
        ),
      )
      .where(whereClause)
      .orderBy(...orderByClauses)
      .limit(filters.pageSize)
      .offset(offset),
    loadScoreContext(organizationId),
  ]);

  const items: LicitacaoComOportunidade[] = rows.map((r) => ({
    ...r.licitacao,
    oportunidadeId: r.oportunidadeId ?? null,
    oportunidadeStatus: r.oportunidadeStatus ?? null,
    oportunidadeFavorito: r.oportunidadeFavorito ?? false,
    goNoGo: calcularScoreGoNoGo(
      r.licitacao,
      scoreCtx.perfil,
      scoreCtx.saudeCofre,
      scoreCtx.now,
    ),
  }));

  const total = Number(count ?? 0);
  return {
    items,
    total,
    page: filters.page,
    pageSize: filters.pageSize,
    totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
  };
}

export async function getLicitacaoById(
  id: string,
  organizationId: string = getOrganizationId(),
): Promise<{
  licitacao: LicitacaoComOportunidade;
  itens: ItemLicitacao[];
} | null> {
  if (!isValidUuid(id)) return null;

  const [row] = await db
    .select({
      licitacao: licitacoes,
      oportunidadeId: oportunidades.id,
      oportunidadeStatus: oportunidades.status,
      oportunidadeFavorito: oportunidades.favorito,
    })
    .from(licitacoes)
    .leftJoin(
      oportunidades,
      and(
        eq(oportunidades.licitacaoId, licitacoes.id),
        eq(oportunidades.organizationId, organizationId),
      ),
    )
    .where(eq(licitacoes.id, id))
    .limit(1);

  if (!row) return null;

  const [itens, scoreCtx] = await Promise.all([
    db
      .select()
      .from(itensLicitacao)
      .where(eq(itensLicitacao.licitacaoId, id))
      .orderBy(asc(itensLicitacao.numeroItem)),
    loadScoreContext(organizationId),
  ]);

  return {
    licitacao: {
      ...row.licitacao,
      oportunidadeId: row.oportunidadeId ?? null,
      oportunidadeStatus: row.oportunidadeStatus ?? null,
      oportunidadeFavorito: row.oportunidadeFavorito ?? false,
      goNoGo: calcularScoreGoNoGo(
        row.licitacao,
        scoreCtx.perfil,
        scoreCtx.saudeCofre,
        scoreCtx.now,
      ),
    },
    itens,
  };
}

export async function listFiltrosSalvos(
  organizationId: string = getOrganizationId(),
): Promise<FiltroSalvo[]> {
  return db
    .select()
    .from(filtrosSalvos)
    .where(eq(filtrosSalvos.organizationId, organizationId))
    .orderBy(desc(filtrosSalvos.createdAt));
}
