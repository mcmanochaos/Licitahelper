import { NextRequest, NextResponse } from "next/server";
import { fetchPcaRadar } from "@/lib/pncp/pca";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const anoRaw = Number(sp.get("ano"));
    const ano = Number.isInteger(anoRaw) && anoRaw >= 2023 ? anoRaw : undefined;
    const idUsuarioRaw = Number(sp.get("idUsuario"));
    const idUsuario =
      Number.isInteger(idUsuarioRaw) && idUsuarioRaw > 0
        ? idUsuarioRaw
        : undefined;

    const result = await fetchPcaRadar({
      ano,
      uf: sp.get("uf") ?? undefined,
      q: sp.get("q") ?? undefined,
      idUsuario,
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("[GET /api/radar]", err);
    return NextResponse.json({
      items: [],
      warning: "Não foi possível consultar o Radar de PCA no momento.",
      cachedAt: new Date().toISOString(),
      source: "PNCP",
    });
  }
}
