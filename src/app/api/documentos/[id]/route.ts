import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { documentos } from "@/db/schema";
import { getDocumentoById } from "@/lib/documentos/queries";
import { calcularStatusDocumento } from "@/lib/documentos/status";
import {
  documentoMetadataSchema,
  validateUploadedFile,
} from "@/lib/documentos/validation";
import { getStorageProvider } from "@/lib/storage";
import { getOrganizationId } from "@/lib/tenant";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const doc = await getDocumentoById(id);
    if (!doc) {
      return NextResponse.json(
        { error: "Documento não encontrado." },
        { status: 404 },
      );
    }
    const statusInfo = calcularStatusDocumento(doc.dataValidade);
    return NextResponse.json({
      ...doc,
      statusValidade: statusInfo.status,
      diasRestantes: statusInfo.diasRestantes,
      statusLabel: statusInfo.label,
      statusDetalhe: statusInfo.detalhe,
      statusBadgeClass: statusInfo.badgeClass,
    });
  } catch (err) {
    console.error("[GET /api/documentos/[id]]", err);
    return NextResponse.json(
      { error: "Erro ao buscar documento." },
      { status: 500 },
    );
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const existing = await getDocumentoById(id);
    if (!existing) {
      return NextResponse.json(
        { error: "Documento não encontrado." },
        { status: 404 },
      );
    }

    const contentType = request.headers.get("content-type") ?? "";
    let rawMeta: Record<string, unknown>;
    let newFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const fileEntry = formData.get("file");
      if (fileEntry instanceof File && fileEntry.size > 0) {
        newFile = fileEntry;
      }
      rawMeta = {
        nome: formData.get("nome")?.toString() ?? existing.nome,
        categoria: formData.get("categoria")?.toString() ?? existing.categoria,
        numeroDocumento:
          formData.get("numeroDocumento")?.toString() ??
          existing.numeroDocumento ??
          "",
        orgaoEmissor:
          formData.get("orgaoEmissor")?.toString() ??
          existing.orgaoEmissor ??
          "",
        dataEmissao:
          formData.get("dataEmissao")?.toString() ?? existing.dataEmissao ?? "",
        dataValidade:
          formData.get("dataValidade")?.toString() ??
          existing.dataValidade ??
          "",
        observacoes:
          formData.get("observacoes")?.toString() ?? existing.observacoes ?? "",
      };
    } else {
      rawMeta = (await request.json()) as Record<string, unknown>;
    }

    const parsed = documentoMetadataSchema.safeParse(rawMeta);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 },
      );
    }

    const storage = getStorageProvider();
    let arquivoUrl = existing.arquivoUrl;
    let mimeType = existing.mimeType;
    let tamanhoBytes = existing.tamanhoBytes;
    const previousUrl = existing.arquivoUrl;
    let replacedFile = false;

    if (newFile) {
      const fileCheck = validateUploadedFile({
        name: newFile.name,
        type: newFile.type,
        size: newFile.size,
      });
      if (!fileCheck.ok) {
        return NextResponse.json({ error: fileCheck.error }, { status: 400 });
      }
      const buffer = Buffer.from(await newFile.arrayBuffer());
      const uploaded = await storage.upload({
        organizationId: getOrganizationId(),
        fileName: fileCheck.safeName,
        mimeType: newFile.type || "application/octet-stream",
        buffer,
      });
      arquivoUrl = uploaded.url;
      mimeType = newFile.type || "application/octet-stream";
      tamanhoBytes = buffer.byteLength;
      replacedFile = true;
    }

    const [updated] = await db
      .update(documentos)
      .set({
        nome: parsed.data.nome,
        categoria: parsed.data.categoria,
        numeroDocumento: parsed.data.numeroDocumento,
        orgaoEmissor: parsed.data.orgaoEmissor,
        dataEmissao: parsed.data.dataEmissao,
        dataValidade: parsed.data.dataValidade,
        observacoes: parsed.data.observacoes,
        arquivoUrl,
        mimeType,
        tamanhoBytes,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(documentos.id, id),
          eq(documentos.organizationId, getOrganizationId()),
        ),
      )
      .returning();

    if (replacedFile && previousUrl && previousUrl !== arquivoUrl) {
      await storage.delete(previousUrl).catch(() => {});
    }

    revalidatePath("/", "layout");
    revalidatePath("/documentos");

    const statusInfo = calcularStatusDocumento(updated.dataValidade);
    return NextResponse.json({
      ...updated,
      statusValidade: statusInfo.status,
      diasRestantes: statusInfo.diasRestantes,
      statusLabel: statusInfo.label,
      statusDetalhe: statusInfo.detalhe,
      statusBadgeClass: statusInfo.badgeClass,
    });
  } catch (err) {
    console.error("[PUT /api/documentos/[id]]", err);
    return NextResponse.json(
      { error: "Erro ao atualizar documento." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const [deleted] = await db
      .delete(documentos)
      .where(
        and(
          eq(documentos.id, id),
          eq(documentos.organizationId, getOrganizationId()),
        ),
      )
      .returning();

    if (!deleted) {
      return NextResponse.json(
        { error: "Documento não encontrado." },
        { status: 404 },
      );
    }

    const storage = getStorageProvider();
    await storage.delete(deleted.arquivoUrl).catch(() => {});

    revalidatePath("/", "layout");
    revalidatePath("/documentos");

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/documentos/[id]]", err);
    return NextResponse.json(
      { error: "Erro ao excluir documento." },
      { status: 500 },
    );
  }
}
