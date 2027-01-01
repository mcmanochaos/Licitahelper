import { desc, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  execucoesSync,
  licitacoes,
  type DetalheModalidadeSync,
  type NewLicitacao,
} from "@/db/schema";
import { DEFAULT_MODALIDADES_SYNC } from "@/lib/constants/pncp";
import { chunkArray, D1_MAX_PARAMS } from "@/lib/db-compat";
import { IS_D1 } from "@/db/schema";
import { pncpFetchJson } from "./client";
import { mapPncpContratacaoToRow } from "./mapper";
import { syncLicitacaoItens } from "./sync-items";
import {
  pncpContratacaoSchema,
  pncpPropostaResponseSchema,
  type CoberturaModalidade,
  type LicitacaoAlteracao,
  type SyncPncpOptions,
  type SyncPncpSummary,
} from "./types";

const PNCP_BASE = "https://pncp.gov.br/api/consulta/v1/contratacoes";
export const PNCP_PUBLICACAO_URL = `${PNCP_BASE}/publicacao`;
export const PNCP_ATUALIZACAO_URL = `${PNCP_BASE}/atualizacao`;

/** Sobreposição da janela incremental: republicação/atualização tardia não escapa. */
export const SOBREPOSICAO_DIAS = 1;
/** Primeira varredura (sem checkpoint): janela padrão em dias. */
export const JANELA_INICIAL_DIAS = 7;

// ---------------------------------------------------------------------------
// Datas (janela civil em America/Sao_Paulo, formato YYYY-MM-DD / AAAAMMDD)
// ---------------------------------------------------------------------------

export function dataCivilSaoPaulo(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function somarDias(dataIso: string, dias: number): string {
  const [y, m, d] = dataIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + dias));
  return dt.toISOString().slice(0, 10);
}

function paraAAAAMMDD(dataIso: string): string {
  return dataIso.replaceAll("-", "");
}

export function buildPncpJanelaUrl(params: {
  endpoint: "publicacao" | "atualizacao";
  dataInicial: string;
  dataFinal: string;
  codigoModalidade: number;
  pagina: number;
  tamanhoPagina: number;
  uf?: string;
}): string {
  const qs = new URLSearchParams({
    dataInicial: paraAAAAMMDD(params.dataInicial),
    dataFinal: paraAAAAMMDD(params.dataFinal),
    codigoModalidadeContratacao: String(params.codigoModalidade),
    pagina: String(params.pagina),
    tamanhoPagina: String(params.tamanhoPagina),
  });
  if (params.uf && params.uf.length === 2) qs.set("uf", params.uf);
  const base =
    params.endpoint === "publicacao"
      ? PNCP_PUBLICACAO_URL
      : PNCP_ATUALIZACAO_URL;
  return `${base}?${qs.toString()}`;
}

/**
 * Decide a janela de uma modalidade: explícita > checkpoint com
 * sobreposição > janela inicial. Pura, para teste.
 */
export function planejarJanela(params: {
  hoje: string;
  dataInicial?: string;
  dataFinal?: string;
  diasJanela?: number;
  checkpointAte?: string | null;
}): { inicio: string; fim: string } {
  const fim = params.dataFinal ?? params.hoje;
  if (params.dataInicial) return { inicio: params.dataInicial, fim };
  if (params.checkpointAte) {
    return { inicio: somarDias(params.checkpointAte, -SOBREPOSICAO_DIAS), fim };
  }
  const dias = params.diasJanela ?? JANELA_INICIAL_DIAS;
  return { inicio: somarDias(fim, -(dias - 1)), fim };
}

// ---------------------------------------------------------------------------
// Checkpoint: última janela coberta por completo, por modalidade/endpoint
// ---------------------------------------------------------------------------

export async function getCheckpointsPncp(): Promise<
  Map<string, string>
> {
  const runs = await db
    .select({
      janelaFim: execucoesSync.janelaFim,
      detalhe: execucoesSync.detalheModalidades,
    })
    .from(execucoesSync)
    .orderBy(desc(execucoesSync.iniciadoAt))
    .limit(60);

  const checkpoints = new Map<string, string>();
  for (const run of runs) {
    for (const det of run.detalhe ?? []) {
      if (!det.completa) continue;
      const chave = `${det.endpoint}:${det.codigoModalidade}`;
      const atual = checkpoints.get(chave);
      if (!atual || det.janelaFim > atual) {
        checkpoints.set(chave, det.janelaFim);
      }
    }
  }
  return checkpoints;
}

// ---------------------------------------------------------------------------
// Upsert em lote (dedupe por numeroControlePNCP, detecta alterações)
// ---------------------------------------------------------------------------


/** Campos gravados pelo upsert (fora id/origem/created_at/updated_at/ultima_vez_visto_em). */
export const CAMPOS_GRAVADOS_LICITACAO = [
  "cnpjOrgao","razaoSocialOrgao","uf","municipio","modalidade","codigoModalidade",
  "objeto","valorEstimado","dataPublicacao","dataAberturaProposta",
  "dataEncerramentoProposta","status","urlEdital","anoCompra","sequencialCompra",
  "numeroCompra","modoDisputa","srp",
] as const;

type CampoGravado = (typeof CAMPOS_GRAVADOS_LICITACAO)[number];
export type LicitacaoComparavel = Pick<NewLicitacao, CampoGravado>;

function valorComparavel(v: unknown): unknown {
  if (v instanceof Date) return v.getTime();
  return v ?? null;
}

/**
 * true se algum campo gravado difere do existente. Registro idêntico NÃO
 * é reescrito: no D1 Free cada linha regravada custa ~8 rows_written
 * (tabela + 7 índices) e o monitor horário estourava o teto diário
 * regravando a mesma janela. ultima_vez_visto_em só anda quando muda.
 */
export function licitacaoMudou(
  prev: LicitacaoComparavel,
  next: LicitacaoComparavel,
): boolean {
  return CAMPOS_GRAVADOS_LICITACAO.some(
    (campo) => valorComparavel(prev[campo]) !== valorComparavel(next[campo]),
  );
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

  const existingRows = [];
  for (const keyChunk of chunkArray(keys, D1_MAX_PARAMS)) {
    existingRows.push(
      ...(await db
        .select({
          id: licitacoes.id,
          numeroControlePNCP: licitacoes.numeroControlePNCP,
          cnpjOrgao: licitacoes.cnpjOrgao,
          razaoSocialOrgao: licitacoes.razaoSocialOrgao,
          uf: licitacoes.uf,
          municipio: licitacoes.municipio,
          modalidade: licitacoes.modalidade,
          codigoModalidade: licitacoes.codigoModalidade,
          objeto: licitacoes.objeto,
          valorEstimado: licitacoes.valorEstimado,
          dataPublicacao: licitacoes.dataPublicacao,
          dataAberturaProposta: licitacoes.dataAberturaProposta,
          dataEncerramentoProposta: licitacoes.dataEncerramentoProposta,
          status: licitacoes.status,
          urlEdital: licitacoes.urlEdital,
          anoCompra: licitacoes.anoCompra,
          sequencialCompra: licitacoes.sequencialCompra,
          numeroCompra: licitacoes.numeroCompra,
          modoDisputa: licitacoes.modoDisputa,
          srp: licitacoes.srp,
        })
        .from(licitacoes)
        .where(inArray(licitacoes.numeroControlePNCP, keyChunk))),
    );
  }

  const existingByKey = new Map(
    existingRows.map((e) => [e.numeroControlePNCP, e]),
  );

  const alteracoes: LicitacaoAlteracao[] = [];

  for (const row of uniqueRows) {
    const prev = existingByKey.get(row.numeroControlePNCP);
    if (!prev) continue;

    const campos: string[] = [];
    if (prev.status !== row.status) campos.push("status");
    if (prev.objeto !== row.objeto) campos.push("objeto");
    if ((prev.valorEstimado ?? null) !== (row.valorEstimado ?? null)) {
      campos.push("valorEstimado");
    }
    const prevAbr = prev.dataAberturaProposta?.getTime() ?? null;
    const nextAbr = row.dataAberturaProposta?.getTime() ?? null;
    if (prevAbr !== nextAbr) campos.push("dataAberturaProposta");
    const prevEnc = prev.dataEncerramentoProposta?.getTime() ?? null;
    const nextEnc = row.dataEncerramentoProposta?.getTime() ?? null;
    if (prevEnc !== nextEnc) campos.push("dataEncerramentoProposta");

    if (campos.length > 0) {
      alteracoes.push({
        licitacaoId: prev.id,
        numeroControlePNCP: row.numeroControlePNCP,
        razaoSocialOrgao: row.razaoSocialOrgao,
        camposAlterados: campos,
      });
    }
  }

  // Só escreve novo ou alterado; idêntico pula a escrita (ver licitacaoMudou).
  const rowsParaEscrever = uniqueRows.filter((row) => {
    const prev = existingByKey.get(row.numeroControlePNCP);
    return !prev || licitacaoMudou(prev, row);
  });

  const agora = new Date();
  // D1: máx. 100 parâmetros/query -> 3 linhas por insert (24 colunas).
  const inserted: { id: string; numeroControlePNCP: string }[] = [];
  for (const rowChunk of chunkArray(rowsParaEscrever, IS_D1 ? 3 : Math.max(rowsParaEscrever.length, 1))) {
    inserted.push(
      ...(await db
        .insert(licitacoes)
        .values(rowChunk.map((r) => ({ ...r, ultimaVezVistoEm: agora })))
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
        ultimaVezVistoEm: sql`excluded.ultima_vez_visto_em`,
        updatedAt: agora,
      },
    })
        .returning({
          id: licitacoes.id,
          numeroControlePNCP: licitacoes.numeroControlePNCP,
        })),
    );
  }

  const novasIds = inserted
    .filter((r) => !existingByKey.has(r.numeroControlePNCP))
    .map((r) => r.id);

  // IDs de todos os registros vistos (inclusive os idênticos não escritos),
  // para o sync de itens continuar funcionando sem escrita.
  const idPorChave = new Map<string, string>();
  for (const e of existingRows) idPorChave.set(e.numeroControlePNCP, e.id);
  for (const r of inserted) idPorChave.set(r.numeroControlePNCP, r.id);

  return {
    savedIds: uniqueRows
      .map((r) => idPorChave.get(r.numeroControlePNCP))
      .filter((id): id is string => Boolean(id)),
    novasIds,
    atualizadasCount: inserted.length - novasIds.length,
    alteracoes,
  };
}

// ---------------------------------------------------------------------------
// Varredura confiável: publicação + atualização, paginação até o fim
// ---------------------------------------------------------------------------

/**
 * Ingestão PNCP por janela de datas:
 * - GET /contratacoes/publicacao (o que foi publicado na janela)
 * - GET /contratacoes/atualizacao (o que mudou na janela — status de quem
 *   já saiu da lista de propostas abertas continua atualizado)
 * Pagina até o fim em cada modalidade, grava checkpoint/cobertura em
 * execucoes_sync e deduplica por numeroControlePNCP.
 */
export async function syncPncp(
  options: SyncPncpOptions = {},
): Promise<SyncPncpSummary> {
  const startedAt = Date.now();
  const agora = options.agora ?? new Date();
  const hoje = dataCivilSaoPaulo(agora);
  const modalidades =
    options.modalidades && options.modalidades.length > 0
      ? options.modalidades
      : DEFAULT_MODALIDADES_SYNC;
  const tamanhoPagina = Math.min(Math.max(options.tamanhoPagina ?? 50, 10), 50);
  const maxPages = options.maxPages ? Math.max(options.maxPages, 1) : null;
  const uf = options.uf?.trim().toUpperCase();
  const endpoints: ("publicacao" | "atualizacao")[] =
    options.comAtualizacao === false
      ? ["publicacao"]
      : ["publicacao", "atualizacao"];
  const fetchJson =
    options.fetchJson ??
    ((url: string) =>
      pncpFetchJson(url, { rateLimitMs: options.rateLimitMs }));

  const checkpoints =
    options.dataInicial || options.diasJanela
      ? new Map<string, string>()
      : await getCheckpointsPncp();

  const summary: SyncPncpSummary = {
    execucaoId: null,
    janelaInicio: hoje,
    janelaFim: options.dataFinal ?? hoje,
    modalidadesProcessadas: [...modalidades],
    paginasLidas: 0,
    registrosRecebidos: 0,
    registrosSalvos: 0,
    registrosInvalidos: 0,
    novasLicitacoes: 0,
    licitacoesAtualizadas: 0,
    novasIds: [],
    alteracoes: [],
    itensSincronizados: 0,
    totalEsperado: 0,
    coberturaCompleta: true,
    cobertura: [],
    erros: [],
    duracaoMs: 0,
  };
  const novasSet = new Set<string>();
  let janelaInicioMin = summary.janelaFim;

  // Modalidades em paralelo (4 por vez): a mesma licitação nunca aparece
  // em duas modalidades, então o upsert concorrente é seguro. O rate
  // limit global do cliente PNCP continua valendo para todas.
  const processarModalidade = async (codigoModalidade: number) => {
    for (const endpoint of endpoints) {
      const janela = planejarJanela({
        hoje,
        dataInicial: options.dataInicial,
        dataFinal: options.dataFinal,
        diasJanela: options.diasJanela,
        checkpointAte:
          checkpoints.get(`${endpoint}:${codigoModalidade}`) ?? null,
      });
      // Atualização tem volume muito maior: janela curta (ontem+hoje) basta
      // para status fresco; publicação mantém a sobreposição do checkpoint.
      if (endpoint === "atualizacao" && !options.dataInicial) {
        const inicioCurto = somarDias(janela.fim, -1);
        if (janela.inicio < inicioCurto) janela.inicio = inicioCurto;
      }
      if (janela.inicio < janelaInicioMin) janelaInicioMin = janela.inicio;

      const cobertura: CoberturaModalidade = {
        codigoModalidade,
        endpoint,
        janelaInicio: janela.inicio,
        janelaFim: janela.fim,
        paginasLidas: 0,
        totalEsperado: 0,
        totalRecebido: 0,
        completa: false,
        erro: null,
      };

      let pagina = 1;
      let totalPaginas = Number.POSITIVE_INFINITY;

      while (pagina <= totalPaginas) {
        if (maxPages !== null && pagina > maxPages) {
          cobertura.erro = `Teto de ${maxPages} página(s) atingido — cobertura parcial`;
          break;
        }
        const url = buildPncpJanelaUrl({
          endpoint,
          dataInicial: janela.inicio,
          dataFinal: janela.fim,
          codigoModalidade,
          pagina,
          tamanhoPagina,
          uf,
        });

        try {
          const rawJson = await fetchJson<unknown>(url);
          if (rawJson === null) {
            // 204: nada publicado/atualizado na janela.
            totalPaginas = pagina - 1;
            break;
          }

          const parsed = pncpPropostaResponseSchema.safeParse(rawJson);
          if (!parsed.success) {
            cobertura.erro = `Payload inesperado do PNCP: ${parsed.error.message}`;
            break;
          }

          const { data } = parsed.data;
          totalPaginas = parsed.data.totalPaginas || pagina;
          if (pagina === 1) {
            cobertura.totalEsperado = parsed.data.totalRegistros ?? data.length;
          }
          cobertura.paginasLidas += 1;
          summary.paginasLidas += 1;

          if (data.length === 0) break;

          cobertura.totalRecebido += data.length;
          summary.registrosRecebidos += data.length;

          const rows: NewLicitacao[] = [];
          for (const rawItem of data) {
            const itemParsed = pncpContratacaoSchema.safeParse(rawItem);
            if (itemParsed.success) {
              rows.push(
                mapPncpContratacaoToRow(itemParsed.data, codigoModalidade),
              );
            } else {
              summary.registrosInvalidos += 1;
            }
          }

          const batch = await upsertLicitacoesBatch(rows);
          summary.registrosSalvos += batch.savedIds.length;
          summary.licitacoesAtualizadas += batch.atualizadasCount;
          for (const id of batch.novasIds) {
            if (!novasSet.has(id)) {
              novasSet.add(id);
              summary.novasIds.push(id);
            }
          }
          summary.alteracoes.push(...batch.alteracoes);

          if (options.withItems && batch.savedIds.length > 0) {
            for (const licitacaoId of batch.savedIds) {
              try {
                summary.itensSincronizados += await syncLicitacaoItens(
                  licitacaoId,
                  { force: false, rateLimitMs: options.rateLimitMs },
                );
              } catch (err) {
                summary.erros.push({
                  contexto: `itens licitacao=${licitacaoId}`,
                  mensagem: err instanceof Error ? err.message : String(err),
                });
              }
            }
          }

          pagina += 1;
        } catch (err) {
          cobertura.erro = err instanceof Error ? err.message : String(err);
          break;
        }
      }

      cobertura.completa =
        cobertura.erro === null &&
        cobertura.totalRecebido >= cobertura.totalEsperado;
      if (!cobertura.completa) {
        summary.coberturaCompleta = false;
        summary.erros.push({
          contexto: `${endpoint} modalidade=${codigoModalidade} janela=${janela.inicio}..${janela.fim}`,
          mensagem:
            cobertura.erro ??
            `Recebidos ${cobertura.totalRecebido} de ${cobertura.totalEsperado} esperados`,
        });
      }
      summary.totalEsperado += cobertura.totalEsperado;
      summary.cobertura.push(cobertura);
    }
  };

  const fila = [...modalidades];
  await Promise.all(
    Array.from({ length: Math.min(4, fila.length) }, async () => {
      let codigo: number | undefined;
      while ((codigo = fila.shift()) !== undefined) {
        await processarModalidade(codigo);
      }
    }),
  );
  summary.cobertura.sort(
    (a, b) =>
      a.codigoModalidade - b.codigoModalidade ||
      a.endpoint.localeCompare(b.endpoint),
  );

  summary.janelaInicio = janelaInicioMin;
  summary.novasLicitacoes = summary.novasIds.length;
  summary.duracaoMs = Date.now() - startedAt;

  if (options.registrarExecucao !== false) {
    const detalhe: DetalheModalidadeSync[] = summary.cobertura.map((c) => ({
      codigoModalidade: c.codigoModalidade,
      endpoint: c.endpoint,
      janelaInicio: c.janelaInicio,
      janelaFim: c.janelaFim,
      paginasLidas: c.paginasLidas,
      totalEsperado: c.totalEsperado,
      totalRecebido: c.totalRecebido,
      completa: c.completa,
      erro: c.erro,
    }));
    const [execucao] = await db
      .insert(execucoesSync)
      .values({
        tipo: options.tipo ?? "MANUAL",
        status: summary.coberturaCompleta
          ? "OK"
          : summary.registrosRecebidos > 0
            ? "PARCIAL"
            : "ERRO",
        novasLicitacoes: summary.novasLicitacoes,
        licitacoesAtualizadas: summary.licitacoesAtualizadas,
        alertasGerados: 0,
        erroDetalhe:
          summary.erros.length > 0
            ? summary.erros
                .slice(0, 5)
                .map((e) => `${e.contexto}: ${e.mensagem}`)
                .join(" | ")
            : null,
        janelaInicio: summary.janelaInicio,
        janelaFim: summary.janelaFim,
        modalidades: [...modalidades],
        paginasLidas: summary.paginasLidas,
        totalEsperado: summary.totalEsperado,
        totalRecebido: summary.registrosRecebidos,
        coberturaCompleta: summary.coberturaCompleta,
        detalheModalidades: detalhe,
        iniciadoAt: agora,
        finalizadoAt: new Date(),
      })
      .returning({ id: execucoesSync.id });
    summary.execucaoId = execucao.id;
  }

  return summary;
}

/** Compatibilidade: nome antigo, comportamento novo (janela por data). */
export const syncPncpPropostas = syncPncp;
