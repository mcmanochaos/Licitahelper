import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { chatMonitoramentos, oportunidades } from "@/db/schema";
import { isPortalCpConfigured } from "@/lib/chat/portalCpConnector";
import {
  countChatNaoLidas,
  listChatMonitoramentos,
} from "@/lib/chat/queries";
import { getOrganizationId } from "@/lib/tenant";

const createMonSchema = z.object({
  oportunidadeId: z.string().uuid("Selecione uma oportunidade."),
  portal: z
    .enum([
      "COMPRAS_GOV",
      "PORTAL_CP",
      "BLL",
      "LICITACOES_E",
      "LICITAR_DIGITAL",
      "BBMNET",
      "OUTRO",
    ])
    .default("COMPRAS_GOV"),
  urlSala: z.string().trim().min(5, "Informe a URL da sala de disputa."),
  identificadorExterno: z.string().trim().optional().nullable(),
});

export async function GET() {
  try {
    const [items, naoLidas] = await Promise.all([
      listChatMonitoramentos(),
      countChatNaoLidas(),
    ]);
    return NextResponse.json({
      items,
      naoLidas,
      pcpConfigured: isPortalCpConfigured(),
    });
  } catch (err) {
    console.error("[GET /api/chat/monitoramentos]", err);
    return NextResponse.json(
      { error: "Erro ao listar monitoramentos de chat." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createMonSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 },
      );
    }

    const orgId = getOrganizationId();
    const [op] = await db
      .select({ id: oportunidades.id })
      .from(oportunidades)
      .where(
        and(
          eq(oportunidades.id, parsed.data.oportunidadeId),
          eq(oportunidades.organizationId, orgId),
        ),
      )
      .limit(1);

    if (!op) {
      return NextResponse.json(
        { error: "Oportunidade não encontrada." },
        { status: 404 },
      );
    }

    const [created] = await db
      .insert(chatMonitoramentos)
      .values({
        organizationId: orgId,
        oportunidadeId: parsed.data.oportunidadeId,
        portal: parsed.data.portal,
        urlSala: parsed.data.urlSala,
        identificadorExterno: parsed.data.identificadorExterno || null,
        ativo: true,
      })
      .returning();

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("[POST /api/chat/monitoramentos]", err);
    return NextResponse.json(
      { error: "Erro ao criar monitoramento de chat." },
      { status: 500 },
    );
  }
}
