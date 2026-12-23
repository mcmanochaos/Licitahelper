import { NextResponse } from "next/server";
import { getDocumentoById } from "@/lib/documentos/queries";
import { sanitizeFileName } from "@/lib/documentos/validation";
import { getStorageProvider } from "@/lib/storage";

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

    const storage = getStorageProvider();
    const buffer = await storage.getBuffer(doc.arquivoUrl);
    const urlExt = doc.arquivoUrl.includes(".")
      ? doc.arquivoUrl.slice(doc.arquivoUrl.lastIndexOf(".")).toLowerCase()
      : "";
    const fileName = sanitizeFileName(
      doc.nome.toLowerCase().endsWith(urlExt) ? doc.nome : `${doc.nome}${urlExt}`,
    );

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": doc.mimeType || "application/octet-stream",
        "Content-Length": String(buffer.byteLength),
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("[GET /api/documentos/[id]/download]", err);
    return NextResponse.json(
      { error: "Arquivo não encontrado no storage." },
      { status: 404 },
    );
  }
}
