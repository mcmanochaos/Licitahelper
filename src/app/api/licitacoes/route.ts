import { NextRequest, NextResponse } from "next/server";
import { searchLicitacoes } from "@/lib/licitacoes/queries";
import { parseLicitacaoSearchParams } from "@/lib/licitacoes/search-params";

export async function GET(request: NextRequest) {
  try {
    const rawParams: Record<string, string | string[]> = {};
    request.nextUrl.searchParams.forEach((value, key) => {
      const existing = rawParams[key];
      if (existing === undefined) {
        rawParams[key] = value;
      } else if (Array.isArray(existing)) {
        existing.push(value);
      } else {
        rawParams[key] = [existing, value];
      }
    });

    const filters = parseLicitacaoSearchParams(rawParams);
    const result = await searchLicitacoes(filters);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[GET /api/licitacoes]", err);
    return NextResponse.json(
      { error: "Erro ao buscar licitações." },
      { status: 500 },
    );
  }
}
