import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { documentos, type DocumentoCategoria } from "@/db/schema";
import { listDocumentosComStatus } from "@/lib/documentos/queries";
import {
  calcularStatusDocumento,
  type StatusValidadeDocumento,
} from "@/lib/documentos/status";
import {
  documentoMetadataSchema,
  validateUploadedFile,
} from "@/lib/documentos/validation";
import { getStorageProvider } from "@/lib/storage";
import { getOrganizationId } from "@/lib/tenant";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const categoria = (sp.get("categoria") || undefined) as
      | DocumentoCategoria
      | undefined;
    const status = (sp.get("status") || undefined) as
      | StatusValidadeDocumento
      | undefined;

    const data = await listDocumentosComStatus({
      q: sp.get("q") ?? undefined,
      categoria,
      status,
    });

    return NextResponse.json(data);
  } catch (err) {
    console.error("[GET /api/documentos]", err);
    return NextResponse.json(
      { error: "Erro ao listar documentos." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const fileEntry = formData.get("file");

    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { error: "Envie o arquivo do documento (campo 'file')." },
        { status: 400 },
      );
    }

    const fileCheck = validateUploadedFile({
      name: fileEntry.name,
      type: fileEntry.type,
      size: fileEntry.size,
    });

    if (!fileCheck.ok) {
      return NextResponse.json({ error: fileCheck.error }, { status: 400 });
    }

    const metadataParsed = documentoMetadataSchema.safeParse({
      nome: formData.get("nome")?.toString() ?? "",
      categoria: formData.get("categoria")?.toString() ?? "",
      numeroDocumento: formData.get("numeroDocumento")?.toString(),
      orgaoEmissor: formData.get("orgaoEmissor")?.toString(),
      dataEmissao: formData.get("dataEmissao")?.toString(),
      dataValidade: formData.get("dataValidade")?.toString(),
      observacoes: formData.get("observacoes")?.toString(),
    });

    if (!metadataParsed.success) {
      return NextResponse.json(
        {
          error:
            metadataParsed.error.issues[0]?.message ??
            "Metadados inválidos para o documento.",
        },
        { status: 400 },
      );
    }

    const organizationId = getOrganizationId();
    const buffer = Buffer.from(await fileEntry.arrayBuffer());
    const storage = getStorageProvider();
    const uploaded = await storage.upload({
      organizationId,
      fileName: fileCheck.safeName,
      mimeType: fileEntry.type || "application/octet-stream",
      buffer,
    });

    const [created] = await db
      .insert(documentos)
      .values({
        organizationId,
        nome: metadataParsed.data.nome,
        categoria: metadataParsed.data.categoria,
        numeroDocumento: metadataParsed.data.numeroDocumento,
        orgaoEmissor: metadataParsed.data.orgaoEmissor,
        dataEmissao: metadataParsed.data.dataEmissao,
        dataValidade: metadataParsed.data.dataValidade,
        arquivoUrl: uploaded.url,
        mimeType: fileEntry.type || "application/octet-stream",
        tamanhoBytes: buffer.byteLength,
        observacoes: metadataParsed.data.observacoes,
      })
      .returning();

    revalidatePath("/", "layout");
    revalidatePath("/documentos");

    const statusInfo = calcularStatusDocumento(created.dataValidade);
    return NextResponse.json(
      {
        ...created,
        statusValidade: statusInfo.status,
        diasRestantes: statusInfo.diasRestantes,
        statusLabel: statusInfo.label,
        statusDetalhe: statusInfo.detalhe,
        statusBadgeClass: statusInfo.badgeClass,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("[POST /api/documentos]", err);
    return NextResponse.json(
      { error: "Erro ao salvar documento." },
      { status: 500 },
    );
  }
}
