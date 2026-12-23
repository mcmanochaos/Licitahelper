import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  analisesEdital,
  documentos,
  oportunidadeDocumentos,
} from "@/db/schema";
import { ensureOportunidade } from "@/lib/oportunidades/queries";
import { getOrganizationId } from "@/lib/tenant";

function normalize(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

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

    const orgDocs = await db
      .select()
      .from(documentos)
      .where(eq(documentos.organizationId, getOrganizationId()));

    const existingItems = await db
      .select({ nomeExigido: oportunidadeDocumentos.nomeExigido })
      .from(oportunidadeDocumentos)
      .where(eq(oportunidadeDocumentos.oportunidadeId, op.id));
    const existingSet = new Set(
      existingItems.map((i) => normalize(i.nomeExigido)),
    );

    let criados = 0;
    let vinculados = 0;

    for (const ex of analise.exigenciasHabilitacao) {
      const key = normalize(ex.item);
      if (existingSet.has(key)) continue;

      // Cruza automaticamente com certidão do Cofre por categoria ou nome
      const matchedDoc =
        orgDocs.find(
          (d) =>
            d.categoria === ex.categoria ||
            normalize(d.nome).includes(key) ||
            key.includes(normalize(d.nome)),
        ) ?? null;

      await db.insert(oportunidadeDocumentos).values({
        oportunidadeId: op.id,
        documentoId: matchedDoc?.id ?? null,
        nomeExigido: ex.item,
        obrigatorio: ex.obrigatorio ?? true,
        status: matchedDoc ? "ANEXADO" : "PENDENTE",
      });

      existingSet.add(key);
      criados += 1;
      if (matchedDoc) vinculados += 1;
    }

    return NextResponse.json({
      ok: true,
      oportunidadeId: op.id,
      criados,
      vinculados,
    });
  } catch (err) {
    console.error("[POST /api/analises/[analiseId]/enviar-checklist]", err);
    return NextResponse.json(
      { error: "Erro ao enviar exigências para o checklist." },
      { status: 500 },
    );
  }
}
