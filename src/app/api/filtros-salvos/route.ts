import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { filtrosSalvos } from "@/db/schema";
import { listFiltrosSalvos } from "@/lib/licitacoes/queries";
import { getOrganizationId } from "@/lib/tenant";

const createFiltroSchema = z.object({
  nome: z.string().trim().min(2, "Informe um nome para o filtro.").max(100),
  palavrasInclusao: z.array(z.string().trim().min(1)).optional().default([]),
  palavrasExclusao: z.array(z.string().trim().min(1)).optional().default([]),
  ufs: z.array(z.string().trim().length(2)).optional().default([]),
  modalidades: z.array(z.string().trim().min(1)).optional().default([]),
  valorMin: z.number().nonnegative().optional().nullable(),
  valorMax: z.number().nonnegative().optional().nullable(),
});

export async function GET() {
  try {
    const items = await listFiltrosSalvos();
    return NextResponse.json({ items });
  } catch (err) {
    console.error("[GET /api/filtros-salvos]", err);
    return NextResponse.json(
      { error: "Erro ao listar filtros salvos." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createFiltroSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 },
      );
    }

    const [created] = await db
      .insert(filtrosSalvos)
      .values({
        organizationId: getOrganizationId(),
        nome: parsed.data.nome,
        palavrasInclusao: parsed.data.palavrasInclusao,
        palavrasExclusao: parsed.data.palavrasExclusao,
        ufs: parsed.data.ufs.map((u) => u.toUpperCase()),
        modalidades: parsed.data.modalidades,
        valorMin:
          parsed.data.valorMin !== null && parsed.data.valorMin !== undefined
            ? parsed.data.valorMin.toFixed(2)
            : null,
        valorMax:
          parsed.data.valorMax !== null && parsed.data.valorMax !== undefined
            ? parsed.data.valorMax.toFixed(2)
            : null,
      })
      .returning();

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("[POST /api/filtros-salvos]", err);
    return NextResponse.json(
      { error: "Erro ao salvar filtro." },
      { status: 500 },
    );
  }
}
