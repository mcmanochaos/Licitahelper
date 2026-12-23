import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { boletimItens } from "@/db/schema";

const patchSchema = z.object({
  lido: z.boolean().optional(),
  descartado: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ itemId: string }> },
) {
  try {
    const { itemId } = await context.params;
    const body = await request.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
    }

    const updates: Partial<typeof boletimItens.$inferInsert> = {};
    if (parsed.data.lido !== undefined) updates.lido = parsed.data.lido;
    if (parsed.data.descartado !== undefined) {
      updates.descartado = parsed.data.descartado;
      if (parsed.data.descartado) updates.lido = true;
    }

    const [updated] = await db
      .update(boletimItens)
      .set(updates)
      .where(eq(boletimItens.id, itemId))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Item do boletim não encontrado." },
        { status: 404 },
      );
    }

    revalidatePath("/", "layout");
    revalidatePath("/boletim");
    return NextResponse.json(updated);
  } catch (err) {
    console.error("[PATCH /api/boletins/itens/[itemId]]", err);
    return NextResponse.json(
      { error: "Erro ao atualizar item do boletim." },
      { status: 500 },
    );
  }
}
