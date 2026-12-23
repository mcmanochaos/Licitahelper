import { SearchX } from "lucide-react";
import { LicitacaoCard } from "@/components/licitacoes/licitacao-card";
import { Pagination } from "@/components/licitacoes/pagination";
import { SearchWorkspace } from "@/components/licitacoes/search-workspace";
import { expandirBuscaComIA } from "@/lib/ai/expandirBusca";
import { listFiltrosSalvos, searchLicitacoes } from "@/lib/licitacoes/queries";
import { parseLicitacaoSearchParams } from "@/lib/licitacoes/search-params";

export const dynamic = "force-dynamic";

export default async function BuscarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const rawParams = await searchParams;
  const filters = parseLicitacaoSearchParams(rawParams);

  let expandedSynonyms: string[] = [];
  let smartWarning: string | null = null;
  if (filters.smart && filters.q) {
    const exp = await expandirBuscaComIA(filters.q);
    expandedSynonyms = exp.synonyms;
    smartWarning = exp.warning;
  }

  const [result, savedFilters] = await Promise.all([
    searchLicitacoes(filters, undefined, expandedSynonyms),
    listFiltrosSalvos(),
  ]);

  return (
    <SearchWorkspace
      filters={filters}
      savedFilters={savedFilters}
      total={result.total}
      expandedSynonyms={expandedSynonyms}
      smartWarning={smartWarning}
    >
      {result.items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <SearchX className="h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            Nenhuma licitação encontrada
          </h3>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            Tente remover alguns filtros ou ajustar as palavras-chave.
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {result.items.map((item) => (
              <LicitacaoCard key={item.id} item={item} />
            ))}
          </div>

          <Pagination
            filters={filters}
            totalPages={result.totalPages}
            total={result.total}
          />
        </>
      )}
    </SearchWorkspace>
  );
}
