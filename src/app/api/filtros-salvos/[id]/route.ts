import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { filtrosSalvos } from "@/db/schema";
import { getOrganizationId } from "@/lib/tenant";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const deleted = await db
      .delete(filtrosSalvos)
      .where(
        and(
          eq(filtrosSalvos.id, id),
          eq(filtrosSalvos.organizationId, getOrganizationId()),
        ),
      )
      .returning({ id: filtrosSalvos.id });

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Filtro não encontrado." },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/filtros-salvos/[id]]", err);
    return NextResponse.json(
      { error: "Erro ao excluir filtro salvo." },
      { status: 500 },
    );
  }
}
