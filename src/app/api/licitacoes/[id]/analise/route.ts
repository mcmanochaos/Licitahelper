import { NextResponse } from "next/server";
import {
  analisarEditalComIA,
  getLatestAnaliseEdital,
  MAX_EDITAL_PDF_BYTES,
} from "@/lib/ai/analisarEdital";
import {
  GeminiNotConfiguredError,
  isGeminiConfigured,
} from "@/lib/ai/client";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const analise = await getLatestAnaliseEdital(id);
    return NextResponse.json({
      analise,
      aiConfigured: isGeminiConfigured(),
    });
  } catch (err) {
    console.error("[GET /api/licitacoes/[id]/analise]", err);
    return NextResponse.json(
      { error: "Erro ao consultar análise salva." },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const contentType = request.headers.get("content-type") ?? "";

    let pdfBuffer: Buffer | undefined;
    let pdfFileName: string | undefined;
    let force = false;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      force = formData.get("force") === "true";
      const fileEntry = formData.get("file");
      if (fileEntry instanceof File && fileEntry.size > 0) {
        const isPdf =
          fileEntry.type === "application/pdf" ||
          fileEntry.name.toLowerCase().endsWith(".pdf");
        if (!isPdf) {
          return NextResponse.json(
            { error: "Envie apenas arquivos em formato PDF." },
            { status: 400 },
          );
        }
        if (fileEntry.size > MAX_EDITAL_PDF_BYTES) {
          return NextResponse.json(
            { error: "O PDF do edital excede o limite de 20 MB." },
            { status: 400 },
          );
        }
        pdfBuffer = Buffer.from(await fileEntry.arrayBuffer());
        pdfFileName = fileEntry.name;
      }
    } else {
      try {
        const body = (await request.json()) as { force?: boolean };
        force = Boolean(body?.force);
      } catch {
        // body vazio é aceito
      }
    }

    const result = await analisarEditalComIA({
      licitacaoId: id,
      pdfBuffer,
      pdfFileName,
      force,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof GeminiNotConfiguredError) {
      return NextResponse.json(
        { error: err.message, code: "AI_NOT_CONFIGURED" },
        { status: 503 },
      );
    }
    console.error("[POST /api/licitacoes/[id]/analise]", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erro ao analisar edital com IA.",
      },
      { status: 500 },
    );
  }
}
