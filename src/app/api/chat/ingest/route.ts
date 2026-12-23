import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { and, eq, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  chatMensagens,
  chatMonitoramentos,
  licitacoes,
  oportunidades,
} from "@/db/schema";
import {
  buildChatMessageHash,
  isMensagemCritica,
} from "@/lib/chat/critical";
import { dispatchNotification } from "@/lib/notifications/dispatcher";
import { getOrganizationId } from "@/lib/tenant";

const ingestSchema = z.object({
  identificadorExterno: z.string().trim().optional(),
  urlSala: z.string().trim().optional(),
  mensagens: z
    .array(
      z.object({
        remetente: z
          .enum(["PREGOEIRO", "SISTEMA", "LICITANTE", "OUTRO"])
          .default("OUTRO"),
        autorNome: z.string().trim().optional().nullable(),
        conteudo: z.string().trim().min(1),
        enviadaEm: z.string().optional(),
      }),
    )
    .min(1),
});

function buildCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("origin") ?? "";
  const allowed =
    origin.startsWith("chrome-extension://") ||
    origin.startsWith("http://localhost:") ||
    origin.startsWith("http://127.0.0.1:");

  if (!allowed) {
    return {
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers":
        "Content-Type, Authorization, x-chat-ingest-token",
    };
  }

  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization, x-chat-ingest-token",
    Vary: "Origin",
  };
}

function isAuthorized(request: Request): boolean {
  const token = process.env.CHAT_INGEST_TOKEN?.trim();
  if (!token) return false;
  const auth = request.headers.get("authorization");
  const custom = request.headers.get("x-chat-ingest-token");
  return auth === `Bearer ${token}` || custom === token;
}

export async function OPTIONS(request: Request) {
  return new NextResponse(null, {
    status: 204,
    headers: buildCorsHeaders(request),
  });
}

export async function POST(request: Request) {
  const cors = buildCorsHeaders(request);

  if (!isAuthorized(request)) {
    return NextResponse.json(
      { error: "Token de ingestão inválido ou ausente." },
      { status: 401, headers: cors },
    );
  }

  try {
    const body = await request.json();
    const parsed = ingestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Payload inválido." },
        { status: 400, headers: cors },
      );
    }

    const { identificadorExterno, urlSala, mensagens } = parsed.data;
    if (!identificadorExterno && !urlSala) {
      return NextResponse.json(
        { error: "Informe identificadorExterno ou urlSala." },
        { status: 400, headers: cors },
      );
    }

    const orgId = getOrganizationId();
    const matchConds = [];
    if (identificadorExterno) {
      matchConds.push(
        eq(chatMonitoramentos.identificadorExterno, identificadorExterno),
      );
    }
    if (urlSala) {
      matchConds.push(eq(chatMonitoramentos.urlSala, urlSala));
    }

    const [mon] = await db
      .select({
        id: chatMonitoramentos.id,
        urlSala: chatMonitoramentos.urlSala,
        orgao: licitacoes.razaoSocialOrgao,
        licitacaoId: licitacoes.id,
      })
      .from(chatMonitoramentos)
      .innerJoin(
        oportunidades,
        eq(chatMonitoramentos.oportunidadeId, oportunidades.id),
      )
      .innerJoin(licitacoes, eq(oportunidades.licitacaoId, licitacoes.id))
      .where(
        and(eq(chatMonitoramentos.organizationId, orgId), or(...matchConds)),
      )
      .limit(1);

    if (!mon) {
      return NextResponse.json(
        { error: "Monitoramento de chat não encontrado." },
        { status: 404, headers: cors },
      );
    }

    let inseridas = 0;
    let criticas = 0;
    let duplicadas = 0;

    for (const msg of mensagens) {
      const enviadaEmDate = msg.enviadaEm
        ? new Date(msg.enviadaEm)
        : new Date();
      const validDate = Number.isNaN(enviadaEmDate.getTime())
        ? new Date()
        : enviadaEmDate;

      const critica = isMensagemCritica(msg.conteudo);
      const hashUnico = buildChatMessageHash({
        monitoramentoId: mon.id,
        remetente: msg.remetente,
        autorNome: msg.autorNome ?? null,
        conteudo: msg.conteudo,
        enviadaEm: validDate,
      });

      const inserted = await db
        .insert(chatMensagens)
        .values({
          monitoramentoId: mon.id,
          remetente: msg.remetente,
          autorNome: msg.autorNome ?? null,
          conteudo: msg.conteudo,
          enviadaEm: validDate,
          critica,
          lida: false,
          hashUnico,
        })
        .onConflictDoNothing({ target: chatMensagens.hashUnico })
        .returning({ id: chatMensagens.id });

      if (inserted.length === 0) {
        duplicadas += 1;
        continue;
      }

      inseridas += 1;
      if (critica) criticas += 1;

      if (msg.remetente === "PREGOEIRO" || critica) {
        const prefixo = critica ? "🚨 [URGENTE] Chat" : "Chat do Pregoeiro";
        await dispatchNotification(
          {
            organizationId: orgId,
            tipo: "ALTERACAO_EDITAL",
            titulo: `${prefixo}: ${mon.orgao}`,
            mensagem: `${msg.conteudo.slice(0, 180)}${
              msg.conteudo.length > 180 ? "…" : ""
            } · Sala: ${mon.urlSala}`,
            linkInterno: `/chat?mon=${mon.id}`,
            licitacaoId: mon.licitacaoId,
            chaveDedup: `chat:${hashUnico}`,
          },
          ["IN_APP", "TELEGRAM", "EMAIL", "WEBHOOK"],
        );
      }
    }

    await db
      .update(chatMonitoramentos)
      .set({ ultimaVerificacaoAt: new Date() })
      .where(eq(chatMonitoramentos.id, mon.id));

    revalidatePath("/", "layout");
    revalidatePath("/chat");

    return NextResponse.json(
      { ok: true, monitoramentoId: mon.id, inseridas, criticas, duplicadas },
      { headers: cors },
    );
  } catch (err) {
    console.error("[POST /api/chat/ingest]", err);
    return NextResponse.json(
      { error: "Erro ao processar mensagens do chat." },
      { status: 500, headers: cors },
    );
  }
}
