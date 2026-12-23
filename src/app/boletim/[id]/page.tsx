import { BoletimInbox } from "@/components/boletins/boletim-inbox";
import {
  countBoletimNaoLidos,
  listBoletimItens,
  listBoletinsResumo,
} from "@/lib/boletins/queries";

export const dynamic = "force-dynamic";

export default async function BoletimDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [boletins, itens, naoLidas] = await Promise.all([
    listBoletinsResumo(),
    listBoletimItens({ boletimId: id }),
    countBoletimNaoLidos(),
  ]);

  return (
    <BoletimInbox
      initialBoletins={boletins}
      initialItens={itens}
      initialNaoLidas={naoLidas}
      activeBoletimId={id}
    />
  );
}
