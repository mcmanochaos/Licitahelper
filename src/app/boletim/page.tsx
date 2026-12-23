import { BoletimInbox } from "@/components/boletins/boletim-inbox";
import {
  countBoletimNaoLidos,
  listBoletimItens,
  listBoletinsResumo,
} from "@/lib/boletins/queries";

export const dynamic = "force-dynamic";

export default async function BoletimPage() {
  const [boletins, itens, naoLidas] = await Promise.all([
    listBoletinsResumo(),
    listBoletimItens(),
    countBoletimNaoLidos(),
  ]);

  return (
    <BoletimInbox
      initialBoletins={boletins}
      initialItens={itens}
      initialNaoLidas={naoLidas}
    />
  );
}
