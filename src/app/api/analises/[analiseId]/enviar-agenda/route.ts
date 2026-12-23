import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  analisesEdital,
  oportunidadeEventos,
  type OportunidadeEventoTipo,
} from "@/db/schema";
import { ensureOportunidade } from "@/lib/oportunidades/queries";

const VALID_TIPOS = new Set<OportunidadeEventoTipo>([
  "ABERTURA",
  "IMPUGNACAO",
  "ESCLARECIMENTO",
  "DISPUTA",
  "ENTREGA",
  "OUTRO",
]);

export async function POST(
  _request: Request,
  context: { params: Promise<{ analiseId: string }> },
) {
  try {
    const { analiseId } = await context.params;
    const [analise] = await db
      .select()
      .from(analisesEdital)
      .where(eq(analisesEdital.id, analiseId))
      .limit(1);

    if (!analise) {
      return NextResponse.json(
        { error: "Análise não encontrada." },
        { status: 404 },
      );
    }

    const op = await ensureOportunidade({
      licitacaoId: analise.licitacaoId,
      status: "ANALISE",
    });

    const existingEvents = await db
      .select({ titulo: oportunidadeEventos.titulo })
      .from(oportunidadeEventos)
      .where(eq(oportunidadeEventos.oportunidadeId, op.id));
    const existingSet = new Set(
      existingEvents.map((e) => e.titulo.toLowerCase()),
    );

    let criados = 0;
    let ignoradosSemData = 0;

    for (const prazo of analise.prazosCriticos) {
      if (!prazo.dataHora) {
        ignoradosSemData += 1;
        continue;
      }
      const dt = new Date(prazo.dataHora);
      if (Number.isNaN(dt.getTime())) {
        ignoradosSemData += 1;
        continue;
      }
      if (existingSet.has(prazo.titulo.toLowerCase())) continue;

      const tipoUpper = prazo.tipo.toUpperCase() as OportunidadeEventoTipo;
      await db.insert(oportunidadeEventos).values({
        oportunidadeId: op.id,
        titulo: prazo.titulo,
        tipo: VALID_TIPOS.has(tipoUpper) ? tipoUpper : "OUTRO",
        dataHora: dt,
        concluido: false,
      });

      existingSet.add(prazo.titulo.toLowerCase());
      criados += 1;
    }

    return NextResponse.json({
      ok: true,
      oportunidadeId: op.id,
      criados,
      ignoradosSemData,
    });
  } catch (err) {
    console.error("[POST /api/analises/[analiseId]/enviar-agenda]", err);
    return NextResponse.json(
      { error: "Erro ao enviar prazos para a agenda." },
      { status: 500 },
    );
  }
}
