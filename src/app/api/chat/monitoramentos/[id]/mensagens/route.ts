import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { chatMensagens } from "@/db/schema";
import { listMensagensByMonitoramento } from "@/lib/chat/queries";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const items = await listMensagensByMonitoramento(id);
    return NextResponse.json({ items });
  } catch (err) {
    console.error("[GET /api/chat/monitoramentos/[id]/mensagens]", err);
    return NextResponse.json(
      { error: "Erro ao carregar mensagens." },
      { status: 500 },
    );
  }
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    await db
      .update(chatMensagens)
      .set({ lida: true })
      .where(
        and(eq(chatMensagens.monitoramentoId, id), eq(chatMensagens.lida, false)),
      );
    revalidatePath("/", "layout");
    revalidatePath("/chat");
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[POST /api/chat/monitoramentos/[id]/mensagens]", err);
    return NextResponse.json(
      { error: "Erro ao marcar mensagens como lidas." },
      { status: 500 },
    );
  }
}
