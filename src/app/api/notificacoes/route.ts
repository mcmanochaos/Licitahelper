import { NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { notificacoes } from "@/db/schema";
import { getOrganizationId } from "@/lib/tenant";

export async function GET() {
  try {
    const orgId = getOrganizationId();
    const [items, [{ unreadCount }]] = await Promise.all([
      db
        .select()
        .from(notificacoes)
        .where(eq(notificacoes.organizationId, orgId))
        .orderBy(desc(notificacoes.createdAt))
        .limit(20),
      db
        .select({ unreadCount: sql<number>`cast(count(*) as integer)` })
        .from(notificacoes)
        .where(
          and(
            eq(notificacoes.organizationId, orgId),
            eq(notificacoes.lida, false),
          ),
        ),
    ]);

    return NextResponse.json({
      items,
      unreadCount: Number(unreadCount ?? 0),
    });
  } catch (err) {
    console.error("[GET /api/notificacoes]", err);
    return NextResponse.json(
      { error: "Erro ao carregar notificações." },
      { status: 500 },
    );
  }
}

export async function POST() {
  try {
    const orgId = getOrganizationId();
    await db
      .update(notificacoes)
      .set({ lida: true })
      .where(
        and(
          eq(notificacoes.organizationId, orgId),
          eq(notificacoes.lida, false),
        ),
      );
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[POST /api/notificacoes]", err);
    return NextResponse.json(
      { error: "Erro ao marcar notificações como lidas." },
      { status: 500 },
    );
  }
}
