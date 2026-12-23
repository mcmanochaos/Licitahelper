import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { itensLicitacao } from "@/db/schema";
import { syncLicitacaoItens } from "@/lib/pncp/sync-items";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const syncedCount = await syncLicitacaoItens(id, { force: true });
    const itens = await db
      .select()
      .from(itensLicitacao)
      .where(eq(itensLicitacao.licitacaoId, id))
      .orderBy(asc(itensLicitacao.numeroItem));

    return NextResponse.json({ syncedCount, itens });
  } catch (err) {
    console.error("[POST /api/licitacoes/[id]/itens/sync]", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erro ao sincronizar itens no PNCP.",
      },
      { status: 500 },
    );
  }
}
