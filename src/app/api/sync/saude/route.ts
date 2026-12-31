import { NextResponse } from "next/server";
import { getSaudeSync } from "@/lib/pncp/health";

/** Saúde da ingestão PNCP: última varredura, cobertura e checkpoints. */
export async function GET() {
  try {
    return NextResponse.json(await getSaudeSync());
  } catch (err) {
    console.error("[GET /api/sync/saude]", err);
    return NextResponse.json(
      { error: "Erro ao consultar a saúde da sincronização." },
      { status: 500 },
    );
  }
}
