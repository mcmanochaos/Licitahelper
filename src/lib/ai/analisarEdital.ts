import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  analisesEdital,
  itensLicitacao,
  licitacoes,
  type AnaliseEdital,
  type AnaliseFonte,
} from "@/db/schema";
import { parseNumeroControlePNCP } from "@/lib/pncp/mapper";
import { getGeminiClient, getGeminiModel } from "./client";
import { registerEditalPdf, saveEditalPdf } from "./editalPdfCache";

export const MAX_EDITAL_PDF_BYTES = 20 * 1024 * 1024; // 20 MB

export const analiseEditalOutputSchema = z.object({
  resumoExecutivo: z.string().min(5),
  veredito: z.enum(["PARTICIPAR", "AVALIAR", "EVITAR"]),
  scoreIA: z.number().min(0).max(100),
  justificativaScore: z.string().default(""),
  exigenciasHabilitacao: z
    .array(
      z.object({
        item: z.string(),
        categoria: z.string().default("HABILITACAO"),
        obrigatorio: z.boolean().default(true),
      }),
    )
    .default([]),
  prazosCriticos: z
    .array(
      z.object({
        titulo: z.string(),
        tipo: z.string().default("OUTRO"),
        dataHora: z.string().nullable().default(null),
        detalhe: z.string().default(""),
      }),
    )
    .default([]),
  armadilhasRiscos: z
    .array(
      z.object({
        nivel: z.enum(["ALTO", "MEDIO", "BAIXO"]),
        titulo: z.string(),
        trechoOuMotivo: z.string(),
      }),
    )
    .default([]),
  itensExtraidos: z
    .array(
      z.object({
        numero: z.union([z.number(), z.string()]),
        descricao: z.string(),
        quantidade: z.number().nullable().default(null),
        unidade: z.string().nullable().default(null),
      }),
    )
    .default([]),
});

export async function getLatestAnaliseEdital(
  licitacaoId: string,
): Promise<AnaliseEdital | null> {
  const [row] = await db
    .select()
    .from(analisesEdital)
    .where(eq(analisesEdital.licitacaoId, licitacaoId))
    .orderBy(desc(analisesEdital.createdAt))
    .limit(1);
  return row ?? null;
}

async function tryFetchPncpAnexoPdf(lic: {
  cnpjOrgao: string;
  anoCompra: number | null;
  sequencialCompra: number | null;
  numeroControlePNCP: string;
}): Promise<{ buffer: Buffer; fileName: string } | null> {
  const parsed = parseNumeroControlePNCP(lic.numeroControlePNCP);
  const cnpj = lic.cnpjOrgao || parsed?.cnpj;
  const ano = lic.anoCompra ?? parsed?.ano;
  const sequencial = lic.sequencialCompra ?? parsed?.sequencial;
  if (!cnpj || !ano || !sequencial) return null;

  try {
    const listUrl = `https://pncp.gov.br/api/consulta/v1/orgaos/${cnpj}/compras/${ano}/${sequencial}/arquivos`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const listRes = await fetch(listUrl, {
      headers: { accept: "application/json" },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!listRes.ok) return null;

    const files = (await listRes.json()) as Array<{
      url?: string;
      titulo?: string;
      sequencialDocumento?: number;
    }>;
    if (!Array.isArray(files) || files.length === 0) return null;

    const pdfCandidate =
      files.find((f) =>
        `${f.titulo ?? ""} ${f.url ?? ""}`.toLowerCase().includes("edital"),
      ) ?? files[0];
    const downloadUrl =
      pdfCandidate.url ??
      (pdfCandidate.sequencialDocumento
        ? `https://pncp.gov.br/api/pncp/v1/orgaos/${cnpj}/compras/${ano}/${sequencial}/arquivos/${pdfCandidate.sequencialDocumento}`
        : null);
    if (!downloadUrl) return null;

    const dlController = new AbortController();
    const dlTimer = setTimeout(() => dlController.abort(), 12000);
    const dlRes = await fetch(downloadUrl, { signal: dlController.signal });
    clearTimeout(dlTimer);
    if (!dlRes.ok) return null;

    const ct = dlRes.headers.get("content-type") ?? "";
    if (!ct.includes("pdf")) return null;

    const arrBuf = await dlRes.arrayBuffer();
    if (arrBuf.byteLength === 0 || arrBuf.byteLength > MAX_EDITAL_PDF_BYTES) {
      return null;
    }

    return {
      buffer: Buffer.from(arrBuf),
      fileName: pdfCandidate.titulo || "edital-pncp.pdf",
    };
  } catch {
    return null;
  }
}

const SYSTEM_PROMPT = `Você é um analista sênior de licitações públicas brasileiras (Lei 14.133/2021).
Analise os dados ou o PDF do edital fornecido e responda EXCLUSIVAMENTE em JSON válido no seguinte formato:
{
  "resumoExecutivo": "string objetiva em português (3 a 6 frases)",
  "veredito": "PARTICIPAR" | "AVALIAR" | "EVITAR",
  "scoreIA": número inteiro de 0 a 100,
  "justificativaScore": "string curta explicando a nota",
  "exigenciasHabilitacao": [
    { "item": "nome da certidão/documento", "categoria": "CERTIDAO_FEDERAL | CERTIDAO_ESTADUAL | CERTIDAO_MUNICIPAL | FGTS | TRABALHISTA | BALANCO | CONTRATO_SOCIAL | ATESTADO_TECNICO | PROCURACAO | OUTRO", "obrigatorio": true }
  ],
  "prazosCriticos": [
    { "titulo": "string", "tipo": "ABERTURA | IMPUGNACAO | ESCLARECIMENTO | DISPUTA | ENTREGA | OUTRO", "dataHora": "ISO 8601 ou null", "detalhe": "string" }
  ],
  "armadilhasRiscos": [
    { "nivel": "ALTO" | "MEDIO" | "BAIXO", "titulo": "string", "trechoOuMotivo": "string" }
  ],
  "itensExtraidos": [
    { "numero": 1, "descricao": "string", "quantidade": número ou null, "unidade": "string ou null" }
  ]
}`;

export async function analisarEditalComIA(options: {
  licitacaoId: string;
  pdfBuffer?: Buffer;
  pdfFileName?: string;
  force?: boolean;
}): Promise<{ analise: AnaliseEdital; fromCache: boolean }> {
  // Retorna cache se não houver novo PDF e force !== true
  if (!options.pdfBuffer && !options.force) {
    const cached = await getLatestAnaliseEdital(options.licitacaoId);
    if (cached) {
      return { analise: cached, fromCache: true };
    }
  }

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

  const itens = await db
    .select()
    .from(itensLicitacao)
    .where(eq(itensLicitacao.licitacaoId, lic.id));

  let fonte: AnaliseFonte = "OBJETO_PNCP";
  let arquivoNome: string | null = null;
  let pdfToSend: Buffer | null = null;

  if (options.pdfBuffer) {
    if (options.pdfBuffer.byteLength > MAX_EDITAL_PDF_BYTES) {
      throw new Error("O PDF do edital excede o limite de 20 MB.");
    }
    fonte = "PDF_UPLOAD";
    arquivoNome = options.pdfFileName ?? "edital.pdf";
    pdfToSend = options.pdfBuffer;
    try {
      const savedUrl = await saveEditalPdf(lic.id, options.pdfBuffer);
      registerEditalPdf(lic.id, savedUrl, arquivoNome);
    } catch {
      // cache local opcional
    }
  } else {
    const anexo = await tryFetchPncpAnexoPdf(lic);
    if (anexo) {
      fonte = "PNCP_ANEXO";
      arquivoNome = anexo.fileName;
      pdfToSend = anexo.buffer;
    }
  }

  const contexto = `Dados estruturados da licitação (PNCP):
- Órgão: ${lic.razaoSocialOrgao} (${lic.uf}${lic.municipio ? ` - ${lic.municipio}` : ""})
- Modalidade: ${lic.modalidade}
- Controle PNCP: ${lic.numeroControlePNCP}
- Objeto: ${lic.objeto}
- Valor Estimado: ${lic.valorEstimado ?? "Não informado"}
- Publicação: ${lic.dataPublicacao?.toISOString() ?? "N/A"}
- Abertura Propostas: ${lic.dataAberturaProposta?.toISOString() ?? "N/A"}
- Encerramento Propostas: ${lic.dataEncerramentoProposta?.toISOString() ?? "N/A"}
- Itens cadastrados (${itens.length}): ${itens
    .slice(0, 30)
    .map(
      (i) =>
        `#${i.numeroItem}: ${i.descricao} (${i.quantidade ?? "?"} ${i.unidade ?? ""})`,
    )
    .join(" | ")}`;

  const parts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [{ text: `${SYSTEM_PROMPT}\n\n${contexto}` }];

  if (pdfToSend) {
    parts.push({
      inlineData: {
        mimeType: "application/pdf",
        data: pdfToSend.toString("base64"),
      },
    });
  }

  const response = await ai.models.generateContent({
    model,
    contents: [{ role: "user", parts }],
    config: {
      responseMimeType: "application/json",
    },
  });

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error("A IA retornou uma resposta vazia.");
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/```$/, "")
      .trim();
    parsedJson = JSON.parse(cleaned);
  }

  const validated = analiseEditalOutputSchema.parse(parsedJson);

  const [saved] = await db
    .insert(analisesEdital)
    .values({
      licitacaoId: lic.id,
      fonte,
      arquivoNome,
      resumoExecutivo: validated.resumoExecutivo,
      veredito: validated.veredito,
      scoreIA: Math.max(0, Math.min(100, Math.round(validated.scoreIA))),
      justificativaScore: validated.justificativaScore,
      exigenciasHabilitacao: validated.exigenciasHabilitacao,
      prazosCriticos: validated.prazosCriticos,
      armadilhasRiscos: validated.armadilhasRiscos,
      itensExtraidos: validated.itensExtraidos,
    })
    .returning();

  return { analise: saved, fromCache: false };
}
