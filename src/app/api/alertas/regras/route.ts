import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { alertasRegras } from "@/db/schema";
import { getOrganizationId } from "@/lib/tenant";

const optionalMoney = z
  .union([z.number().nonnegative(), z.string(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === "") return null;
    const num =
      typeof val === "number"
        ? val
        : Number(val.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(num) && num >= 0 ? num.toFixed(2) : null;
  });

const createRegraSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome da regra.").max(120),
  ativo: z.boolean().optional().default(true),
  palavrasInclusao: z.array(z.string().trim().min(1)).optional().default([]),
  palavrasExclusao: z.array(z.string().trim().min(1)).optional().default([]),
  ufs: z.array(z.string().trim().length(2)).optional().default([]),
  modalidades: z.array(z.string().trim().min(1)).optional().default([]),
  valorMin: optionalMoney,
  valorMax: optionalMoney,
  scoreMinimo: z
    .union([z.number().int().min(0).max(100), z.null()])
    .optional()
    .default(null),
  canais: z
    .array(z.enum(["IN_APP", "EMAIL", "TELEGRAM", "WEBHOOK"]))
    .min(1)
    .optional()
    .default(["IN_APP"]),
});

export async function GET() {
  try {
    const items = await db
      .select()
      .from(alertasRegras)
      .where(eq(alertasRegras.organizationId, getOrganizationId()))
      .orderBy(desc(alertasRegras.createdAt));
    return NextResponse.json({ items });
  } catch (err) {
    console.error("[GET /api/alertas/regras]", err);
    return NextResponse.json(
      { error: "Erro ao listar regras de alerta." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createRegraSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 },
      );
    }

    const [created] = await db
      .insert(alertasRegras)
      .values({
        organizationId: getOrganizationId(),
        nome: parsed.data.nome,
        ativo: parsed.data.ativo,
        palavrasInclusao: parsed.data.palavrasInclusao,
        palavrasExclusao: parsed.data.palavrasExclusao,
        ufs: parsed.data.ufs.map((u) => u.toUpperCase()),
        modalidades: parsed.data.modalidades,
        valorMin: parsed.data.valorMin ?? null,
        valorMax: parsed.data.valorMax ?? null,
        scoreMinimo: parsed.data.scoreMinimo ?? null,
        canais: parsed.data.canais,
      })
      .returning();

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("[POST /api/alertas/regras]", err);
    return NextResponse.json(
      { error: "Erro ao criar regra de alerta." },
      { status: 500 },
    );
  }
}
