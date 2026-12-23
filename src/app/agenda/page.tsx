import { AgendaView } from "@/components/agenda/agenda-view";
import { listAgendaItems } from "@/lib/agenda/queries";

export const dynamic = "force-dynamic";

export default async function AgendaPage() {
  const items = await listAgendaItems({ includeEncerradas: false });
  return <AgendaView initialItems={items} />;
}
