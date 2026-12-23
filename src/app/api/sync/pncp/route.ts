import { NextResponse } from "next/server";
import { z } from "zod";
import { syncPncpPropostas } from "@/lib/pncp/sync";

const syncBodySchema = z
  .object({
    uf: z.string().trim().length(2).optional(),
    modalidades: z.array(z.number().int().positive()).optional(),
    diasFinais: z.number().int().min(1).max(365).optional(),
    maxPages: z.number().int().min(1).max(50).optional(),
    withItems: z.boolean().optional(),
  })
  .optional();

export async function POST(request: Request) {
  const secret = process.env.SYNC_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    let rawBody: unknown = undefined;
    try {
      rawBody = await request.json();
    } catch {
      rawBody = undefined;
    }

    const parsed = syncBodySchema.safeParse(rawBody);
    const options = parsed.success && parsed.data ? parsed.data : {};
    const summary = await syncPncpPropostas(options);
    return NextResponse.json(summary);
  } catch (err) {
    console.error("[POST /api/sync/pncp]", err);
    return NextResponse.json(
      { error: "Erro ao executar sincronização PNCP." },
      { status: 500 },
    );
  }
}
