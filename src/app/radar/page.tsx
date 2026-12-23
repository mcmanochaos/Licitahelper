import { RadarView } from "@/components/radar/radar-view";

export const dynamic = "force-dynamic";

export default async function RadarPage() {
  // Não bloqueia SSR se a API do governo estiver lenta; usuário pode consultar sob demanda
  return (
    <RadarView
      initialData={{
        items: [],
        warning:
          "Clique em 'Consultar PCA' para buscar itens diretamente da API pública do PNCP (pode variar conforme disponibilidade do portal do governo).",
        cachedAt: new Date().toISOString(),
        source: "PNCP",
      }}
    />
  );
}
