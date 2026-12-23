import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { oportunidadeDocumentos } from "@/db/schema";
import { updateChecklistItemSchema } from "@/lib/oportunidades/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; itemId: string }> },
) {
  try {
    const { id, itemId } = await context.params;
    const body = await request.json();
    const parsed = updateChecklistItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 },
      );
    }

    const updates: Partial<typeof oportunidadeDocumentos.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (parsed.data.nomeExigido !== undefined)
      updates.nomeExigido = parsed.data.nomeExigido;
    if (parsed.data.obrigatorio !== undefined)
      updates.obrigatorio = parsed.data.obrigatorio;
    if (parsed.data.documentoId !== undefined) {
      updates.documentoId = parsed.data.documentoId;
      if (parsed.data.status === undefined) {
        updates.status = parsed.data.documentoId ? "ANEXADO" : "PENDENTE";
      }
    }
    if (parsed.data.status !== undefined) updates.status = parsed.data.status;

    const [updated] = await db
      .update(oportunidadeDocumentos)
      .set(updates)
      .where(
        and(
          eq(oportunidadeDocumentos.id, itemId),
          eq(oportunidadeDocumentos.oportunidadeId, id),
        ),
      )
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Item de checklist não encontrado." },
        { status: 404 },
      );
    }

    return NextResponse.json(updated);
  } catch (err) {
    console.error("[PATCH /api/oportunidades/[id]/documentos/[itemId]]", err);
    return NextResponse.json(
      { error: "Erro ao atualizar item de checklist." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; itemId: string }> },
) {
  try {
    const { id, itemId } = await context.params;
    const deleted = await db
      .delete(oportunidadeDocumentos)
      .where(
        and(
          eq(oportunidadeDocumentos.id, itemId),
          eq(oportunidadeDocumentos.oportunidadeId, id),
        ),
      )
      .returning({ id: oportunidadeDocumentos.id });

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Item de checklist não encontrado." },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/oportunidades/[id]/documentos/[itemId]]", err);
    return NextResponse.json(
      { error: "Erro ao remover item de checklist." },
      { status: 500 },
    );
  }
}
