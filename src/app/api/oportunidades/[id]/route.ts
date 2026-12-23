import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { oportunidades } from "@/db/schema";
import { getOportunidadeDetalhe } from "@/lib/oportunidades/queries";
import { updateOportunidadeSchema } from "@/lib/oportunidades/validation";
import { getOrganizationId } from "@/lib/tenant";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const detalhe = await getOportunidadeDetalhe(id);
    if (!detalhe) {
      return NextResponse.json(
        { error: "Oportunidade não encontrada." },
        { status: 404 },
      );
    }
    return NextResponse.json(detalhe);
  } catch (err) {
    console.error("[GET /api/oportunidades/[id]]", err);
    return NextResponse.json(
      { error: "Erro ao carregar oportunidade." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateOportunidadeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 },
      );
    }

    const updates: Partial<typeof oportunidades.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (parsed.data.status !== undefined) updates.status = parsed.data.status;
    if (parsed.data.favorito !== undefined)
      updates.favorito = parsed.data.favorito;
    if (parsed.data.prioridade !== undefined)
      updates.prioridade = parsed.data.prioridade;
    if (parsed.data.valorProposta !== undefined)
      updates.valorProposta = parsed.data.valorProposta;
    if (parsed.data.motivoPerda !== undefined)
      updates.motivoPerda = parsed.data.motivoPerda;
    if (parsed.data.responsavel !== undefined)
      updates.responsavel = parsed.data.responsavel;

    const [updated] = await db
      .update(oportunidades)
      .set(updates)
      .where(
        and(
          eq(oportunidades.id, id),
          eq(oportunidades.organizationId, getOrganizationId()),
        ),
      )
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Oportunidade não encontrada." },
        { status: 404 },
      );
    }

    return NextResponse.json(updated);
  } catch (err) {
    console.error("[PATCH /api/oportunidades/[id]]", err);
    return NextResponse.json(
      { error: "Erro ao atualizar oportunidade." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const deleted = await db
      .delete(oportunidades)
      .where(
        and(
          eq(oportunidades.id, id),
          eq(oportunidades.organizationId, getOrganizationId()),
        ),
      )
      .returning({ id: oportunidades.id });

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Oportunidade não encontrada." },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/oportunidades/[id]]", err);
    return NextResponse.json(
      { error: "Erro ao remover oportunidade." },
      { status: 500 },
    );
  }
}
