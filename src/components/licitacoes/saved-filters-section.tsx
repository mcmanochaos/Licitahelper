"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, Trash2 } from "lucide-react";
import type { FiltroSalvo } from "@/db/schema";
import { serializeLicitacaoFilters } from "@/lib/licitacoes/search-params";

export function SavedFiltersSection({ items }: { items: FiltroSalvo[] }) {
  const router = useRouter();
  const [removingId, setRemovingId] = useState<string | null>(null);

  if (items.length === 0) {
    return (
      <div className="space-y-2">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <Bookmark className="h-3.5 w-3.5" />
          Filtros Salvos
        </h3>
        <p className="text-xs text-slate-400">
          Nenhum filtro salvo ainda. Use &ldquo;Salvar filtro&rdquo; na barra de
          busca.
        </p>
      </div>
    );
  }

  const handleApply = (filtro: FiltroSalvo) => {
    const qs = serializeLicitacaoFilters({
      q: filtro.palavrasInclusao.join(" "),
      exclude: filtro.palavrasExclusao,
      ufs: filtro.ufs,
      modalidades: filtro.modalidades,
      valorMin: filtro.valorMin ? Number(filtro.valorMin) : undefined,
      valorMax: filtro.valorMax ? Number(filtro.valorMax) : undefined,
      page: 1,
    });
    router.push(qs ? `/buscar?${qs}` : "/buscar");
  };

  const handleDelete = async (id: string) => {
    setRemovingId(id);
    try {
      await fetch(`/api/filtros-salvos/${id}`, { method: "DELETE" });
      router.refresh();
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="space-y-2">
      <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
        <Bookmark className="h-3.5 w-3.5" />
        Filtros Salvos
      </h3>
      <div className="space-y-1.5">
        {items.map((filtro) => (
          <div
            key={filtro.id}
            className="group flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 hover:border-blue-200 hover:bg-blue-50/60"
          >
            <button
              type="button"
              onClick={() => handleApply(filtro)}
              className="min-w-0 flex-1 truncate text-left text-xs font-medium text-slate-700 group-hover:text-blue-700 cursor-pointer"
            >
              {filtro.nome}
            </button>
            <button
              type="button"
              onClick={() => handleDelete(filtro.id)}
              disabled={removingId === filtro.id}
              className="text-slate-400 hover:text-red-600 cursor-pointer"
              aria-label={`Excluir filtro ${filtro.nome}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
