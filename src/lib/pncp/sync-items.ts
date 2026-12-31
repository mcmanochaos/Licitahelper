import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { itensLicitacao, licitacoes } from "@/db/schema";
import { pncpFetchJson } from "./client";
import { mapPncpItemToRow, parseNumeroControlePNCP } from "./mapper";
import { pncpItemSchema } from "./types";
import { chunkArray } from "@/lib/db-compat";
import { IS_D1 } from "@/db/schema";

export interface SyncItemsOptions {
  force?: boolean;
  rateLimitMs?: number;
}

export async function syncLicitacaoItens(
  licitacaoId: string,
  options: SyncItemsOptions = {},
): Promise<number> {
  const [lic] = await db
    .select({
      id: licitacoes.id,
      cnpjOrgao: licitacoes.cnpjOrgao,
      anoCompra: licitacoes.anoCompra,
      sequencialCompra: licitacoes.sequencialCompra,
      numeroControlePNCP: licitacoes.numeroControlePNCP,
      itensSincronizadosEm: licitacoes.itensSincronizadosEm,
    })
    .from(licitacoes)
    .where(eq(licitacoes.id, licitacaoId))
    .limit(1);

  if (!lic) {
    throw new Error("Licitação não encontrada.");
  }

  if (lic.itensSincronizadosEm && !options.force) {
    return 0;
  }

  const parsedId = parseNumeroControlePNCP(lic.numeroControlePNCP);
  const cnpj = lic.cnpjOrgao || parsedId?.cnpj;
  const ano = lic.anoCompra ?? parsedId?.ano;
  const sequencial = lic.sequencialCompra ?? parsedId?.sequencial;

  if (!cnpj || !ano || !sequencial) {
    return 0;
  }

  const url = `https://pncp.gov.br/api/pncp/v1/orgaos/${cnpj}/compras/${ano}/${sequencial}/itens?pagina=1&tamanhoPagina=200`;
  const raw = await pncpFetchJson<unknown>(url, {
    rateLimitMs: options.rateLimitMs,
    maxRetries: 3,
    timeoutMs: 12_000,
  });

  const rows = [];
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      const parsed = pncpItemSchema.safeParse(entry);
      if (parsed.success) {
        rows.push(mapPncpItemToRow(lic.id, parsed.data));
      }
    }
  }

  for (const rowChunk of chunkArray(rows, IS_D1 ? 10 : Math.max(rows.length, 1))) {
    await db
      .insert(itensLicitacao)
      .values(rowChunk)
      .onConflictDoUpdate({
        target: [itensLicitacao.licitacaoId, itensLicitacao.numeroItem],
        set: {
          descricao: sql`excluded.descricao`,
          quantidade: sql`excluded.quantidade`,
          unidade: sql`excluded.unidade`,
          valorUnitarioEstimado: sql`excluded.valor_unitario_estimado`,
          valorTotal: sql`excluded.valor_total`,
        },
      });
  }

  await db
    .update(licitacoes)
    .set({ itensSincronizadosEm: new Date(), updatedAt: new Date() })
    .where(eq(licitacoes.id, lic.id));

  return rows.length;
}
