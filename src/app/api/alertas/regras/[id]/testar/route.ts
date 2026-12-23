import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { alertasRegras, type CanalNotificacao } from "@/db/schema";
import { dispatchNotification } from "@/lib/notifications/dispatcher";
import { getOrganizationId } from "@/lib/tenant";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const [regra] = await db
      .select()
      .from(alertasRegras)
      .where(
        and(
          eq(alertasRegras.id, id),
          eq(alertasRegras.organizationId, getOrganizationId()),
        ),
      )
      .limit(1);

    if (!regra) {
      return NextResponse.json(
        { error: "Regra não encontrada." },
        { status: 404 },
      );
    }

    const canais = (
      regra.canais.length > 0 ? regra.canais : ["IN_APP"]
    ) as CanalNotificacao[];

    const result = await dispatchNotification(
      {
        organizationId: getOrganizationId(),
        tipo: "SYNC",
        titulo: `Teste de alerta: ${regra.nome}`,
        mensagem:
          "Este é um disparo de teste gerado manualmente na tela de Alertas.",
        linkInterno: "/alertas",
        chaveDedup: `teste:${regra.id}:${Date.now()}`,
      },
      canais,
    );

    return NextResponse.json(result);
  } catch (err) {
    console.error("[POST /api/alertas/regras/[id]/testar]", err);
    return NextResponse.json(
      { error: "Erro ao disparar teste de alerta." },
      { status: 500 },
    );
  }
}
