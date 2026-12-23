import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { notificacoes } from "@/db/schema";
import { getOrganizationId } from "@/lib/tenant";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const [updated] = await db
      .update(notificacoes)
      .set({ lida: true })
      .where(
        and(
          eq(notificacoes.id, id),
          eq(notificacoes.organizationId, getOrganizationId()),
        ),
      )
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Notificação não encontrada." },
        { status: 404 },
      );
    }
    return NextResponse.json(updated);
  } catch (err) {
    console.error("[PATCH /api/notificacoes/[id]]", err);
    return NextResponse.json(
      { error: "Erro ao atualizar notificação." },
      { status: 500 },
    );
  }
}
