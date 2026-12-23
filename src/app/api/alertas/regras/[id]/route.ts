import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { alertasRegras } from "@/db/schema";
import { getOrganizationId } from "@/lib/tenant";

const patchRegraSchema = z.object({
  nome: z.string().trim().min(2).max(120).optional(),
  ativo: z.boolean().optional(),
  palavrasInclusao: z.array(z.string().trim().min(1)).optional(),
  palavrasExclusao: z.array(z.string().trim().min(1)).optional(),
  ufs: z.array(z.string().trim().length(2)).optional(),
  modalidades: z.array(z.string().trim().min(1)).optional(),
  valorMin: z.union([z.number().nonnegative(), z.string(), z.null()]).optional(),
  valorMax: z.union([z.number().nonnegative(), z.string(), z.null()]).optional(),
  scoreMinimo: z.union([z.number().int().min(0).max(100), z.null()]).optional(),
  canais: z
    .array(z.enum(["IN_APP", "EMAIL", "TELEGRAM", "WEBHOOK"]))
    .min(1)
    .optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchRegraSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 },
      );
    }

    const updates: Partial<typeof alertasRegras.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (parsed.data.nome !== undefined) updates.nome = parsed.data.nome;
    if (parsed.data.ativo !== undefined) updates.ativo = parsed.data.ativo;
    if (parsed.data.palavrasInclusao !== undefined)
      updates.palavrasInclusao = parsed.data.palavrasInclusao;
    if (parsed.data.palavrasExclusao !== undefined)
      updates.palavrasExclusao = parsed.data.palavrasExclusao;
    if (parsed.data.ufs !== undefined)
      updates.ufs = parsed.data.ufs.map((u) => u.toUpperCase());
    if (parsed.data.modalidades !== undefined)
      updates.modalidades = parsed.data.modalidades;
    if (parsed.data.scoreMinimo !== undefined)
      updates.scoreMinimo = parsed.data.scoreMinimo;
    if (parsed.data.canais !== undefined) updates.canais = parsed.data.canais;
    if (parsed.data.valorMin !== undefined) {
      updates.valorMin =
        parsed.data.valorMin === null || parsed.data.valorMin === ""
          ? null
          : Number(parsed.data.valorMin).toFixed(2);
    }
    if (parsed.data.valorMax !== undefined) {
      updates.valorMax =
        parsed.data.valorMax === null || parsed.data.valorMax === ""
          ? null
          : Number(parsed.data.valorMax).toFixed(2);
    }

    const [updated] = await db
      .update(alertasRegras)
      .set(updates)
      .where(
        and(
          eq(alertasRegras.id, id),
          eq(alertasRegras.organizationId, getOrganizationId()),
        ),
      )
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Regra não encontrada." },
        { status: 404 },
      );
    }

    return NextResponse.json(updated);
  } catch (err) {
    console.error("[PATCH /api/alertas/regras/[id]]", err);
    return NextResponse.json(
      { error: "Erro ao atualizar regra." },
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
      .delete(alertasRegras)
      .where(
        and(
          eq(alertasRegras.id, id),
          eq(alertasRegras.organizationId, getOrganizationId()),
        ),
      )
      .returning({ id: alertasRegras.id });

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Regra não encontrada." },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/alertas/regras/[id]]", err);
    return NextResponse.json(
      { error: "Erro ao remover regra." },
      { status: 500 },
    );
  }
}
