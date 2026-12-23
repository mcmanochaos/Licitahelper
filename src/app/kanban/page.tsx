import { KanbanBoard } from "@/components/kanban/kanban-board";
import { listDocumentosComStatus } from "@/lib/documentos/queries";
import { listOportunidades } from "@/lib/oportunidades/queries";

export const dynamic = "force-dynamic";

export default async function KanbanPage({
  searchParams,
}: {
  searchParams: Promise<{ open?: string }>;
}) {
  const sp = await searchParams;
  const [cards, docsData] = await Promise.all([
    listOportunidades({ includeDescartadas: false }),
    listDocumentosComStatus(),
  ]);

  return (
    <KanbanBoard
      initialCards={cards}
      cofreDocumentos={docsData.items}
      initialOpenId={sp.open ?? null}
    />
  );
}
