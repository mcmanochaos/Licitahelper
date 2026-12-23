import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { oportunidadeDocumentos, oportunidades } from "@/db/schema";
import { createChecklistItemSchema } from "@/lib/oportunidades/validation";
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
    const parsed = createChecklistItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 },
      );
    }

    const status =
      parsed.data.status ?? (parsed.data.documentoId ? "ANEXADO" : "PENDENTE");

    const [created] = await db
      .insert(oportunidadeDocumentos)
      .values({
        oportunidadeId: id,
        nomeExigido: parsed.data.nomeExigido,
        obrigatorio: parsed.data.obrigatorio,
        documentoId: parsed.data.documentoId ?? null,
        status,
      })
      .returning();

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("[POST /api/oportunidades/[id]/documentos]", err);
    return NextResponse.json(
      { error: "Erro ao adicionar item ao checklist." },
      { status: 500 },
    );
  }
}
