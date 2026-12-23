import { ChatCentral } from "@/components/chat/chat-central";
import { isPortalCpConfigured } from "@/lib/chat/portalCpConnector";
import { listChatMonitoramentos } from "@/lib/chat/queries";
import { listOportunidades } from "@/lib/oportunidades/queries";

export const dynamic = "force-dynamic";

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ mon?: string }>;
}) {
  const sp = await searchParams;
  const [monitoramentos, oportunidades] = await Promise.all([
    listChatMonitoramentos(),
    listOportunidades({ includeDescartadas: false }),
  ]);

  return (
    <ChatCentral
      initialMonitoramentos={monitoramentos}
      oportunidadesOptions={oportunidades.map((op) => ({
        id: op.id,
        orgao: op.licitacao.razaoSocialOrgao,
        uf: op.licitacao.uf,
      }))}
      pcpConfigured={isPortalCpConfigured()}
      initialMonId={sp.mon ?? null}
    />
  );
}
