import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  editalPerguntas,
  itensLicitacao,
  licitacoes,
  type EditalPergunta,
} from "@/db/schema";
import { getGeminiClient, getGeminiModel } from "./client";
import {
  getCachedEditalPdf,
  registerEditalPdf,
  saveEditalPdf,
} from "./editalPdfCache";

export async function listEditalPerguntas(
  licitacaoId: string,
): Promise<EditalPergunta[]> {
  return db
    .select()
    .from(editalPerguntas)
    .where(eq(editalPerguntas.licitacaoId, licitacaoId))
    .orderBy(asc(editalPerguntas.createdAt));
}

export async function perguntarAoEdital(options: {
  licitacaoId: string;
  pergunta: string;
  pdfBuffer?: Buffer;
  pdfFileName?: string;
}): Promise<EditalPergunta> {
  const ai = getGeminiClient();
  const model = getGeminiModel();

  const [lic] = await db
    .select()
    .from(licitacoes)
    .where(eq(licitacoes.id, options.licitacaoId))
    .limit(1);

  if (!lic) {
    throw new Error("Licitação não encontrada.");
  }

  let pdfToUse: Buffer | null = null;
  let pdfLabel: string | null = null;

  if (options.pdfBuffer) {
    pdfToUse = options.pdfBuffer;
    pdfLabel = options.pdfFileName ?? "edital.pdf";
    try {
      const savedUrl = await saveEditalPdf(lic.id, options.pdfBuffer);
      registerEditalPdf(lic.id, savedUrl, pdfLabel);
    } catch {
      // ignora erro de cache local
    }
  } else {
    const cached = await getCachedEditalPdf(lic.id);
    if (cached) {
      pdfToUse = cached.buffer;
      pdfLabel = cached.fileName;
    }
  }

  const [itens, history] = await Promise.all([
    db
      .select()
      .from(itensLicitacao)
      .where(eq(itensLicitacao.licitacaoId, lic.id)),
    listEditalPerguntas(lic.id),
  ]);

  const systemInstructions = `Você é um especialista jurídico-técnico em licitações públicas brasileiras (Lei 14.133/2021).
Responda à pergunta do usuário de forma objetiva, direta e em português.
REGRAS:
- Se houver PDF anexado, cite os trechos, itens ou cláusulas exatas onde encontrou a informação.
- Se a informação NÃO constar no documento ou nos dados estruturados fornecidos, avise claramente: "Não encontrei essa informação no edital/dados fornecidos."
- Nunca invente percentuais, prazos ou exigências.`;

  const contexto = `Dados estruturados da licitação:
- Órgão: ${lic.razaoSocialOrgao} (${lic.uf})
- Modalidade: ${lic.modalidade}
- Controle PNCP: ${lic.numeroControlePNCP}
- Objeto: ${lic.objeto}
- Valor Estimado: ${lic.valorEstimado ?? "Não informado"}
- Abertura: ${lic.dataAberturaProposta?.toISOString() ?? "N/A"}
- Encerramento: ${lic.dataEncerramentoProposta?.toISOString() ?? "N/A"}
- PDF disponível: ${pdfLabel ?? "Nenhum (apenas metadados do PNCP)"}
- Itens (${itens.length}): ${itens
    .slice(0, 20)
    .map((i) => `#${i.numeroItem}: ${i.descricao}`)
    .join(" | ")}

Histórico recente de perguntas:
${history
  .slice(-5)
  .map((h) => `P: ${h.pergunta}\nR: ${h.resposta}`)
  .join("\n---\n")}`;

  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [
    {
      text: `${systemInstructions}\n\n${contexto}\n\nPergunta atual: ${options.pergunta}`,
    },
  ];

  if (pdfToUse) {
    parts.push({
      inlineData: {
        mimeType: "application/pdf",
        data: pdfToUse.toString("base64"),
      },
    });
  }

  const response = await ai.models.generateContent({
    model,
    contents: [{ role: "user", parts }],
  });

  const resposta =
    response.text?.trim() ||
    "Não encontrei essa informação no edital/dados fornecidos.";

  const [saved] = await db
    .insert(editalPerguntas)
    .values({
      licitacaoId: lic.id,
      pergunta: options.pergunta.trim(),
      resposta,
    })
    .returning();

  return saved;
}
