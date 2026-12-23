import { NextRequest, NextResponse } from "next/server";
import { listAgendaItems } from "@/lib/agenda/queries";

export async function GET(request: NextRequest) {
  try {
    const includeEncerradas =
      request.nextUrl.searchParams.get("includeEncerradas") === "true";
    const items = await listAgendaItems({ includeEncerradas });
    return NextResponse.json({ items });
  } catch (err) {
    console.error("[GET /api/agenda]", err);
    return NextResponse.json(
      { error: "Erro ao carregar agenda." },
      { status: 500 },
    );
  }
}
