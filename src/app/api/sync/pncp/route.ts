import { NextResponse } from "next/server";
import { z } from "zod";
import { syncPncp } from "@/lib/pncp/sync";

const syncBodySchema = z
  .object({
    uf: z.string().trim().length(2).optional(),
    modalidades: z.array(z.number().int().positive()).optional(),
    dataInicial: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    dataFinal: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    diasJanela: z.number().int().min(1).max(90).optional(),
    maxPages: z.number().int().min(1).max(500).optional(),
    withItems: z.boolean().optional(),
    comAtualizacao: z.boolean().optional(),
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
    const summary = await syncPncp(options);
    return NextResponse.json(summary);
  } catch (err) {
    console.error("[POST /api/sync/pncp]", err);
    return NextResponse.json(
      { error: "Erro ao executar sincronização PNCP." },
      { status: 500 },
    );
  }
}
