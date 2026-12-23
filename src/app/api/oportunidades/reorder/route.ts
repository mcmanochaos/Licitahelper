import { NextResponse } from "next/server";
import { reorderOportunidades } from "@/lib/oportunidades/queries";
import { reorderOportunidadesSchema } from "@/lib/oportunidades/validation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = reorderOportunidadesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Payload de reorder inválido." },
        { status: 400 },
      );
    }

    await reorderOportunidades(parsed.data);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[POST /api/oportunidades/reorder]", err);
    return NextResponse.json(
      { error: "Erro ao mover oportunidade no Kanban." },
      { status: 500 },
    );
  }
}
