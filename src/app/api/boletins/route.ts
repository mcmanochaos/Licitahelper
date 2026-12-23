import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import type { BoletimSlot } from "@/db/schema";
import { gerarBoletim } from "@/lib/boletins/gerarBoletim";
import {
  countBoletimNaoLidos,
  listBoletimItens,
  listBoletinsResumo,
} from "@/lib/boletins/queries";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const slotRaw = sp.get("slot");
    const slot =
      slotRaw === "09H" ||
      slotRaw === "13H" ||
      slotRaw === "18H" ||
      slotRaw === "MANUAL"
        ? (slotRaw as BoletimSlot)
        : undefined;
    const boletimId = sp.get("boletimId") ?? undefined;
    const includeDescartados = sp.get("includeDescartados") === "true";

    const [boletins, itens, naoLidas] = await Promise.all([
      listBoletinsResumo(),
      listBoletimItens({ boletimId, slot, includeDescartados }),
      countBoletimNaoLidos(),
    ]);

    return NextResponse.json({ boletins, itens, naoLidas });
  } catch (err) {
    console.error("[GET /api/boletins]", err);
    return NextResponse.json(
      { error: "Erro ao listar boletins." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    let slot: BoletimSlot = "MANUAL";
    let skipExternalSync = false;
    try {
      const body = (await request.json()) as {
        slot?: BoletimSlot;
        skipExternalSync?: boolean;
      };
      if (body.slot) slot = body.slot;
      skipExternalSync = Boolean(body.skipExternalSync);
    } catch {
      // body vazio
    }

    const result = await gerarBoletim({ slot, skipExternalSync });
    revalidatePath("/", "layout");
    revalidatePath("/boletim");
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("[POST /api/boletins]", err);
    return NextResponse.json(
      { error: "Erro ao gerar boletim de teste." },
      { status: 500 },
    );
  }
}
