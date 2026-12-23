import { inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { licitacoes, type NewLicitacao } from "@/db/schema";
import { DEFAULT_MODALIDADES_SYNC } from "@/lib/constants/pncp";
import { pncpFetchJson } from "./client";
import { mapPncpContratacaoToRow } from "./mapper";
import { syncLicitacaoItens } from "./sync-items";
import {
  pncpContratacaoSchema,
  pncpPropostaResponseSchema,
  type LicitacaoAlteracao,
  type SyncPncpOptions,
  type SyncPncpSummary,
} from "./types";

const PNCP_PROPOSTA_URL =
  "https://pncp.gov.br/api/consulta/v1/contratacoes/proposta";

function formatDateYYYYMMDD(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

async function upsertLicitacoesBatch(rows: NewLicitacao[]): Promise<{
  savedIds: string[];
  novasIds: string[];
  atualizadasCount: number;
  alteracoes: LicitacaoAlteracao[];
}> {
  if (rows.length === 0) {
    return { savedIds: [], novasIds: [], atualizadasCount: 0, alteracoes: [] };
  }

  const uniqueMap = new Map<string, NewLicitacao>();
  for (const row of rows) {
    uniqueMap.set(row.numeroControlePNCP, row);
  }
  const uniqueRows = Array.from(uniqueMap.values());
  const keys = uniqueRows.map((r) => r.numeroControlePNCP);

  const existingRows = await db
    .select({
      id: licitacoes.id,
      numeroControlePNCP: licitacoes.numeroControlePNCP,
      status: licitacoes.status,
      valorEstimado: licitacoes.valorEstimado,
      dataAberturaProposta: licitacoes.dataAberturaProposta,
    })
    .from(licitacoes)
    .where(inArray(licitacoes.numeroControlePNCP, keys));

  const existingByKey = new Map(
    existingRows.map((e) => [e.numeroControlePNCP, e]),
  );

  const alteracoes: LicitacaoAlteracao[] = [];

  for (const row of uniqueRows) {
    const prev = existingByKey.get(row.numeroControlePNCP);
    if (!prev) continue;

    const campos: string[] = [];
    if (prev.status !== row.status) campos.push("status");
    const prevVal = prev.valorEstimado ?? null;
    const nextVal = row.valorEstimado ?? null;
    if (prevVal !== nextVal) campos.push("valorEstimado");

    const prevAbr = prev.dataAberturaProposta?.getTime() ?? null;
    const nextAbr = row.dataAberturaProposta?.getTime() ?? null;
    if (prevAbr !== nextAbr) campos.push("dataAberturaProposta");

    if (campos.length > 0) {
      alteracoes.push({
        licitacaoId: prev.id,
        numeroControlePNCP: row.numeroControlePNCP,
        razaoSocialOrgao: row.razaoSocialOrgao,
        camposAlterados: campos,
      });
    }
  }

  const inserted = await db
    .insert(licitacoes)
    .values(uniqueRows)
    .onConflictDoUpdate({
      target: licitacoes.numeroControlePNCP,
      set: {
        cnpjOrgao: sql`excluded.cnpj_orgao`,
        razaoSocialOrgao: sql`excluded.razao_social_orgao`,
        uf: sql`excluded.uf`,
        municipio: sql`excluded.municipio`,
        modalidade: sql`excluded.modalidade`,
        codigoModalidade: sql`excluded.codigo_modalidade`,
        objeto: sql`excluded.objeto`,
        valorEstimado: sql`excluded.valor_estimado`,
        dataPublicacao: sql`excluded.data_publicacao`,
        dataAberturaProposta: sql`excluded.data_abertura_proposta`,
        dataEncerramentoProposta: sql`excluded.data_encerramento_proposta`,
        status: sql`excluded.status`,
        urlEdital: sql`excluded.url_edital`,
        anoCompra: sql`excluded.ano_compra`,
        sequencialCompra: sql`excluded.sequencial_compra`,
        numeroCompra: sql`excluded.numero_compra`,
        modoDisputa: sql`excluded.modo_disputa`,
        srp: sql`excluded.srp`,
        updatedAt: sql`now()`,
      },
    })
    .returning({
      id: licitacoes.id,
      numeroControlePNCP: licitacoes.numeroControlePNCP,
    });

  const novasIds = inserted
    .filter((r) => !existingByKey.has(r.numeroControlePNCP))
    .map((r) => r.id);

  return {
    savedIds: inserted.map((r) => r.id),
    novasIds,
    atualizadasCount: inserted.length - novasIds.length,
    alteracoes,
  };
}

/**
 * Consome GET https://pncp.gov.br/api/consulta/v1/contratacoes/proposta
 * com paginação segura, retry exponencial, rate limit educado e upsert por numeroControlePNCP.
 */
export async function syncPncpPropostas(
  options: SyncPncpOptions = {},
): Promise<SyncPncpSummary> {
  const startedAt = Date.now();
  const modalidades =
    options.modalidades && options.modalidades.length > 0
      ? options.modalidades
      : DEFAULT_MODALIDADES_SYNC;
  const diasFinais = options.diasFinais ?? 90;
  const tamanhoPagina = Math.min(Math.max(options.tamanhoPagina ?? 50, 10), 50);
  const maxPages = Math.max(options.maxPages ?? 5, 1);
  const uf = options.uf?.trim().toUpperCase();

  const dataFinalDate = new Date(Date.now() + diasFinais * 24 * 60 * 60 * 1000);
  const dataFinal = formatDateYYYYMMDD(dataFinalDate);

  const summary: SyncPncpSummary = {
    modalidadesProcessadas: [],
    paginasLidas: 0,
    registrosRecebidos: 0,
    registrosSalvos: 0,
    novasLicitacoes: 0,
    licitacoesAtualizadas: 0,
    novasIds: [],
    alteracoes: [],
    itensSincronizados: 0,
    erros: [],
    duracaoMs: 0,
  };

  for (const codigoModalidade of modalidades) {
    summary.modalidadesProcessadas.push(codigoModalidade);

    for (let pagina = 1; pagina <= maxPages; pagina++) {
      const params = new URLSearchParams({
        dataFinal,
        codigoModalidadeContratacao: String(codigoModalidade),
        pagina: String(pagina),
        tamanhoPagina: String(tamanhoPagina),
      });
      if (uf && uf.length === 2) {
        params.set("uf", uf);
      }

      const url = `${PNCP_PROPOSTA_URL}?${params.toString()}`;

      try {
        const rawJson = await pncpFetchJson<unknown>(url, {
          rateLimitMs: options.rateLimitMs,
        });

        if (rawJson === null) {
          // 204 No Content -> fim da paginação para esta modalidade
          break;
        }

        const parsed = pncpPropostaResponseSchema.safeParse(rawJson);
        if (!parsed.success) {
          summary.erros.push({
            contexto: `modalidade=${codigoModalidade} pagina=${pagina}`,
            mensagem: `Payload inesperado do PNCP: ${parsed.error.message}`,
          });
          break;
        }

        const { data, totalPaginas } = parsed.data;
        summary.paginasLidas += 1;

        if (!data.length) {
          break;
        }

        summary.registrosRecebidos += data.length;
        const rows: NewLicitacao[] = [];

        for (const rawItem of data) {
          const itemParsed = pncpContratacaoSchema.safeParse(rawItem);
          if (itemParsed.success) {
            rows.push(
              mapPncpContratacaoToRow(itemParsed.data, codigoModalidade),
            );
          }
        }

        const batchResult = await upsertLicitacoesBatch(rows);
        const savedIds = batchResult.savedIds;
        summary.registrosSalvos += savedIds.length;
        summary.novasLicitacoes += batchResult.novasIds.length;
        summary.licitacoesAtualizadas += batchResult.atualizadasCount;
        summary.novasIds.push(...batchResult.novasIds);
        summary.alteracoes.push(...batchResult.alteracoes);

        if (options.withItems && savedIds.length > 0) {
          for (const licitacaoId of savedIds) {
            try {
              const itemsCount = await syncLicitacaoItens(licitacaoId, {
                force: false,
                rateLimitMs: options.rateLimitMs,
              });
              summary.itensSincronizados += itemsCount;
            } catch (err) {
              summary.erros.push({
                contexto: `itens licitacao=${licitacaoId}`,
                mensagem: err instanceof Error ? err.message : String(err),
              });
            }
          }
        }

        if (totalPaginas > 0 && pagina >= totalPaginas) {
          break;
        }
      } catch (err) {
        summary.erros.push({
          contexto: `modalidade=${codigoModalidade} pagina=${pagina}`,
          mensagem: err instanceof Error ? err.message : String(err),
        });
        break;
      }
    }
  }

  summary.duracaoMs = Date.now() - startedAt;
  return summary;
}
