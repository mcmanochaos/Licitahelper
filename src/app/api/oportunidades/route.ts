import { NextRequest, NextResponse } from "next/server";
import type { OportunidadePrioridade } from "@/db/schema";
import {
  ensureOportunidade,
  listOportunidades,
} from "@/lib/oportunidades/queries";
import { createOportunidadeSchema } from "@/lib/oportunidades/validation";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const rawPrioridade = sp.get("prioridade");
    const prioridade =
      rawPrioridade === "BAIXA" ||
      rawPrioridade === "MEDIA" ||
      rawPrioridade === "ALTA"
        ? (rawPrioridade as OportunidadePrioridade)
        : undefined;

    const items = await listOportunidades({
      q: sp.get("q") ?? undefined,
      favorito: sp.get("favorito") === "true",
      prioridade,
      uf: sp.get("uf") ?? undefined,
      includeDescartadas: sp.get("includeDescartadas") === "true",
    });

    return NextResponse.json({ items });
  } catch (err) {
    console.error("[GET /api/oportunidades]", err);
    return NextResponse.json(
      { error: "Erro ao listar oportunidades." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createOportunidadeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 },
      );
    }

    const oportunidade = await ensureOportunidade(parsed.data);
    return NextResponse.json(oportunidade, { status: 201 });
  } catch (err) {
    console.error("[POST /api/oportunidades]", err);
    return NextResponse.json(
      { error: "Erro ao salvar oportunidade no Kanban." },
      { status: 500 },
    );
  }
}
