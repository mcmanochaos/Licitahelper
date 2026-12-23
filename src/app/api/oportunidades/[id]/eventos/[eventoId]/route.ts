import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { oportunidadeEventos } from "@/db/schema";
import { updateEventoSchema } from "@/lib/oportunidades/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; eventoId: string }> },
) {
  try {
    const { id, eventoId } = await context.params;
    const body = await request.json();
    const parsed = updateEventoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 },
      );
    }

    const updates: Partial<typeof oportunidadeEventos.$inferInsert> = {};
    if (parsed.data.titulo !== undefined) updates.titulo = parsed.data.titulo;
    if (parsed.data.tipo !== undefined) updates.tipo = parsed.data.tipo;
    if (parsed.data.concluido !== undefined)
      updates.concluido = parsed.data.concluido;
    if (parsed.data.dataHora !== undefined) {
      const dt = new Date(parsed.data.dataHora);
      if (Number.isNaN(dt.getTime())) {
        return NextResponse.json(
          { error: "Data/hora inválida." },
          { status: 400 },
        );
      }
      updates.dataHora = dt;
    }

    const [updated] = await db
      .update(oportunidadeEventos)
      .set(updates)
      .where(
        and(
          eq(oportunidadeEventos.id, eventoId),
          eq(oportunidadeEventos.oportunidadeId, id),
        ),
      )
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Evento não encontrado." },
        { status: 404 },
      );
    }
    return NextResponse.json(updated);
  } catch (err) {
    console.error("[PATCH /api/oportunidades/[id]/eventos/[eventoId]]", err);
    return NextResponse.json(
      { error: "Erro ao atualizar evento." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; eventoId: string }> },
) {
  try {
    const { id, eventoId } = await context.params;
    const deleted = await db
      .delete(oportunidadeEventos)
      .where(
        and(
          eq(oportunidadeEventos.id, eventoId),
          eq(oportunidadeEventos.oportunidadeId, id),
        ),
      )
      .returning({ id: oportunidadeEventos.id });

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Evento não encontrado." },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/oportunidades/[id]/eventos/[eventoId]]", err);
    return NextResponse.json(
      { error: "Erro ao remover evento." },
      { status: 500 },
    );
  }
}
