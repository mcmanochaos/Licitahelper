import { DocumentosView } from "@/components/documentos/documentos-view";
import { listDocumentosComStatus } from "@/lib/documentos/queries";

export const dynamic = "force-dynamic";

export default async function DocumentosPage() {
  const { items, resumo } = await listDocumentosComStatus();
  return <DocumentosView initialItems={items} initialResumo={resumo} />;
}
