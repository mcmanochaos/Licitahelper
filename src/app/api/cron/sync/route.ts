import { NextResponse } from "next/server";
import { runMonitor } from "@/lib/monitoramento/runMonitor";

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const execucao = await runMonitor({ tipo: "CRON" });
  return NextResponse.json(execucao);
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const execucao = await runMonitor({ tipo: "CRON" });
  return NextResponse.json(execucao);
}
