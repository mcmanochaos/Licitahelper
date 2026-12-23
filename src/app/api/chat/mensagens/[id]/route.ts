import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { chatMensagens } from "@/db/schema";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const [updated] = await db
      .update(chatMensagens)
      .set({ lida: true })
      .where(eq(chatMensagens.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Mensagem não encontrada." },
        { status: 404 },
      );
    }

    revalidatePath("/", "layout");
    revalidatePath("/chat");
    return NextResponse.json(updated);
  } catch (err) {
    console.error("[PATCH /api/chat/mensagens/[id]]", err);
    return NextResponse.json(
      { error: "Erro ao marcar mensagem como lida." },
      { status: 500 },
    );
  }
}
