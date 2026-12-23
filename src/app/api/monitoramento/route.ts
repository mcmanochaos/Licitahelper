import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { execucoesSync } from "@/db/schema";
import { runMonitor } from "@/lib/monitoramento/runMonitor";
import { getNotificationChannelsStatus } from "@/lib/notifications/dispatcher";

export async function GET() {
  try {
    const logs = await db
      .select()
      .from(execucoesSync)
      .orderBy(desc(execucoesSync.iniciadoAt))
      .limit(25);

    return NextResponse.json({
      logs,
      channels: getNotificationChannelsStatus(),
    });
  } catch (err) {
    console.error("[GET /api/monitoramento]", err);
    return NextResponse.json(
      { error: "Erro ao carregar logs de monitoramento." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    let skipExternalSync = false;
    try {
      const body = (await request.json()) as { skipExternalSync?: boolean };
      skipExternalSync = Boolean(body?.skipExternalSync);
    } catch {
      // body vazio
    }

    const execucao = await runMonitor({
      tipo: "MANUAL",
      skipExternalSync,
    });
    return NextResponse.json(execucao);
  } catch (err) {
    console.error("[POST /api/monitoramento]", err);
    return NextResponse.json(
      { error: "Erro ao executar verificação." },
      { status: 500 },
    );
  }
}
