import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { oportunidadeEventos, oportunidades } from "@/db/schema";
import { createEventoSchema } from "@/lib/oportunidades/validation";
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
    const parsed = createEventoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 },
      );
    }

    const dataHora = new Date(parsed.data.dataHora);
    if (Number.isNaN(dataHora.getTime())) {
      return NextResponse.json(
        { error: "Data/hora inválida." },
        { status: 400 },
      );
    }

    const [created] = await db
      .insert(oportunidadeEventos)
      .values({
        oportunidadeId: id,
        titulo: parsed.data.titulo,
        tipo: parsed.data.tipo,
        dataHora,
        concluido: parsed.data.concluido,
      })
      .returning();

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("[POST /api/oportunidades/[id]/eventos]", err);
    return NextResponse.json(
      { error: "Erro ao criar evento." },
      { status: 500 },
    );
  }
}
