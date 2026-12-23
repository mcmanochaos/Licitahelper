import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { chatMonitoramentos } from "@/db/schema";
import { getOrganizationId } from "@/lib/tenant";

const patchSchema = z.object({
  ativo: z.boolean().optional(),
  urlSala: z.string().trim().min(5).optional(),
  identificadorExterno: z.string().trim().nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
    }
    const [updated] = await db
      .update(chatMonitoramentos)
      .set(parsed.data)
      .where(
        and(
          eq(chatMonitoramentos.id, id),
          eq(chatMonitoramentos.organizationId, getOrganizationId()),
        ),
      )
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Monitoramento não encontrado." },
        { status: 404 },
      );
    }
    return NextResponse.json(updated);
  } catch (err) {
    console.error("[PATCH /api/chat/monitoramentos/[id]]", err);
    return NextResponse.json(
      { error: "Erro ao atualizar monitoramento." },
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
      .delete(chatMonitoramentos)
      .where(
        and(
          eq(chatMonitoramentos.id, id),
          eq(chatMonitoramentos.organizationId, getOrganizationId()),
        ),
      )
      .returning({ id: chatMonitoramentos.id });

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Monitoramento não encontrado." },
        { status: 404 },
      );
    }
    revalidatePath("/", "layout");
    revalidatePath("/chat");
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/chat/monitoramentos/[id]]", err);
    return NextResponse.json(
      { error: "Erro ao excluir monitoramento." },
      { status: 500 },
    );
  }
}
