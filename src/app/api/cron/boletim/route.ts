import { NextResponse } from "next/server";
import { z } from "zod";
import { gerarBoletim } from "@/lib/boletins/gerarBoletim";

const bodySchema = z
  .object({
    slot: z.enum(["09H", "13H", "18H", "MANUAL"]).optional(),
    skipExternalSync: z.boolean().optional(),
  })
  .optional();

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    let raw: unknown = undefined;
    try {
      raw = await request.json();
    } catch {
      raw = undefined;
    }
    const parsed = bodySchema.safeParse(raw);
    const result = await gerarBoletim(
      parsed.success && parsed.data ? parsed.data : {},
    );
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("[POST /api/cron/boletim]", err);
    return NextResponse.json(
      { error: "Erro ao gerar boletim." },
      { status: 500 },
    );
  }
}
