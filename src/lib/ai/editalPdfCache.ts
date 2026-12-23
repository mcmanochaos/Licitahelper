import { getStorageProvider } from "@/lib/storage";

function keyFor(licitacaoId: string): string {
  return `local://editais-cache/${licitacaoId}/edital.pdf`;
}

export async function saveEditalPdf(
  licitacaoId: string,
  buffer: Buffer,
): Promise<string> {
  const storage = getStorageProvider();
  const uploaded = await storage.upload({
    organizationId: `editais-cache-${licitacaoId}`,
    fileName: "edital.pdf",
    mimeType: "application/pdf",
    buffer,
  });
  return uploaded.url;
}

export async function loadEditalPdf(
  storageUrl: string | null | undefined,
): Promise<Buffer | null> {
  if (!storageUrl) return null;
  try {
    const storage = getStorageProvider();
    return await storage.getBuffer(storageUrl);
  } catch {
    return null;
  }
}

// Cache em memória do último PDF salvo por licitação (evita schema extra)
const pdfKeyByLicitacao = new Map<string, { url: string; fileName: string }>();

export function registerEditalPdf(
  licitacaoId: string,
  url: string,
  fileName: string,
) {
  pdfKeyByLicitacao.set(licitacaoId, { url, fileName });
}

export async function getCachedEditalPdf(
  licitacaoId: string,
): Promise<{ buffer: Buffer; fileName: string } | null> {
  const entry = pdfKeyByLicitacao.get(licitacaoId);
  if (!entry) return null;
  const buffer = await loadEditalPdf(entry.url);
  if (!buffer) return null;
  return { buffer, fileName: entry.fileName };
}

export { keyFor as editalCacheKeyFor };
