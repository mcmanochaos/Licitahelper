import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { oportunidadeNotas, oportunidades } from "@/db/schema";
import { createNotaSchema } from "@/lib/oportunidades/validation";
import { getOrganizationId } from "@/lib/tenant";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const [op] = await db
      .select({ id: oportunidades.id })
      .from(oportunidades)
      .where(
        and(
          eq(oportunidades.id, id),
          eq(oportunidades.organizationId, getOrganizationId()),
        ),
      )
      .limit(1);

    if (!op) {
      return NextResponse.json(
        { error: "Oportunidade não encontrada." },
        { status: 404 },
      );
    }

    const body = await request.json();
    const parsed = createNotaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 },
      );
    }

    const [created] = await db
      .insert(oportunidadeNotas)
      .values({
        oportunidadeId: id,
        autor: parsed.data.autor,
        conteudo: parsed.data.conteudo,
      })
      .returning();

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("[POST /api/oportunidades/[id]/notas]", err);
    return NextResponse.json(
      { error: "Erro ao criar nota." },
      { status: 500 },
    );
  }
}
