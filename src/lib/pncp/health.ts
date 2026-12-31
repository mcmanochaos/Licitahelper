import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { execucoesSync, licitacoes } from "@/db/schema";
import { DEFAULT_MODALIDADES_SYNC, MODALIDADE_BY_CODE } from "@/lib/constants/pncp";
import { getCheckpointsPncp } from "./sync";

export interface SaudeSync {
  ultimaVarredura: {
    id: string;
    status: string;
    iniciadoAt: string;
    finalizadoAt: string | null;
    janelaInicio: string | null;
    janelaFim: string | null;
    modalidades: number[];
    paginasLidas: number;
    totalEsperado: number;
    totalRecebido: number;
    novasLicitacoes: number;
    coberturaCompleta: boolean;
    erroDetalhe: string | null;
  } | null;
  checkpoints: {
    codigoModalidade: number;
    modalidade: string;
    publicacaoAte: string | null;
    atualizacaoAte: string | null;
  }[];
  totalLicitacoesPncp: number;
  totalExemplosSeed: number;
}

/** Saúde da ingestão: última varredura, cobertura e checkpoint por modalidade. */
export async function getSaudeSync(): Promise<SaudeSync> {
  const [ultima] = await db
    .select()
    .from(execucoesSync)
    .orderBy(desc(execucoesSync.iniciadoAt))
    .limit(1);

  const checkpoints = await getCheckpointsPncp();

  const [{ totalPncp }] = await db
    .select({ totalPncp: sql<number>`cast(count(*) as integer)` })
    .from(licitacoes)
    .where(eq(licitacoes.origem, "PNCP"));
  const [{ totalSeed }] = await db
    .select({ totalSeed: sql<number>`cast(count(*) as integer)` })
    .from(licitacoes)
    .where(eq(licitacoes.origem, "SEED_EXEMPLO"));

  return {
    ultimaVarredura: ultima
      ? {
          id: ultima.id,
          status: ultima.status,
          iniciadoAt: ultima.iniciadoAt.toISOString(),
          finalizadoAt: ultima.finalizadoAt?.toISOString() ?? null,
          janelaInicio: ultima.janelaInicio,
          janelaFim: ultima.janelaFim,
          modalidades: ultima.modalidades,
          paginasLidas: ultima.paginasLidas,
          totalEsperado: ultima.totalEsperado,
          totalRecebido: ultima.totalRecebido,
          novasLicitacoes: ultima.novasLicitacoes,
          coberturaCompleta: ultima.coberturaCompleta,
          erroDetalhe: ultima.erroDetalhe,
        }
      : null,
    checkpoints: DEFAULT_MODALIDADES_SYNC.map((codigo) => ({
      codigoModalidade: codigo,
      modalidade: MODALIDADE_BY_CODE.get(codigo) ?? String(codigo),
      publicacaoAte: checkpoints.get(`publicacao:${codigo}`) ?? null,
      atualizacaoAte: checkpoints.get(`atualizacao:${codigo}`) ?? null,
    })),
    totalLicitacoesPncp: Number(totalPncp ?? 0),
    totalExemplosSeed: Number(totalSeed ?? 0),
  };
}
