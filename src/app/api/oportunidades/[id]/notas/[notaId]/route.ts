import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { oportunidadeNotas } from "@/db/schema";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; notaId: string }> },
) {
  try {
    const { id, notaId } = await context.params;
    const deleted = await db
      .delete(oportunidadeNotas)
      .where(
        and(
          eq(oportunidadeNotas.id, notaId),
          eq(oportunidadeNotas.oportunidadeId, id),
        ),
      )
      .returning({ id: oportunidadeNotas.id });

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Nota não encontrada." },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/oportunidades/[id]/notas/[notaId]]", err);
    return NextResponse.json(
      { error: "Erro ao remover nota." },
      { status: 500 },
    );
  }
}
