import { NextResponse } from "next/server";
import { MAX_EDITAL_PDF_BYTES } from "@/lib/ai/analisarEdital";
import {
  GeminiNotConfiguredError,
  isGeminiConfigured,
} from "@/lib/ai/client";
import {
  listEditalPerguntas,
  perguntarAoEdital,
} from "@/lib/ai/pergunteEdital";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const items = await listEditalPerguntas(id);
    return NextResponse.json({
      items,
      aiConfigured: isGeminiConfigured(),
    });
  } catch (err) {
    console.error("[GET /api/licitacoes/[id]/perguntas]", err);
    return NextResponse.json(
      { error: "Erro ao carregar histórico de perguntas." },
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

    let pergunta = "";
    let pdfBuffer: Buffer | undefined;
    let pdfFileName: string | undefined;

    if (contentType.includes("multipart/form-data")) {
      const fd = await request.formData();
      pergunta = fd.get("pergunta")?.toString().trim() ?? "";
      const fileEntry = fd.get("file");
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
            { error: "O PDF excede o limite de 20 MB." },
            { status: 400 },
          );
        }
        pdfBuffer = Buffer.from(await fileEntry.arrayBuffer());
        pdfFileName = fileEntry.name;
      }
    } else {
      const body = (await request.json()) as { pergunta?: string };
      pergunta = (body.pergunta ?? "").trim();
    }

    if (pergunta.length < 3) {
      return NextResponse.json(
        { error: "Escreva uma pergunta com pelo menos 3 caracteres." },
        { status: 400 },
      );
    }

    const saved = await perguntarAoEdital({
      licitacaoId: id,
      pergunta,
      pdfBuffer,
      pdfFileName,
    });

    return NextResponse.json(saved, { status: 201 });
  } catch (err) {
    if (err instanceof GeminiNotConfiguredError) {
      return NextResponse.json(
        { error: err.message, code: "AI_NOT_CONFIGURED" },
        { status: 503 },
      );
    }
    console.error("[POST /api/licitacoes/[id]/perguntas]", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erro ao consultar o edital com IA.",
      },
      { status: 500 },
    );
  }
}
