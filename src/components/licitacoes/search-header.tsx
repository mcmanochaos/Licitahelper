"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { BookmarkPlus, Filter, Search, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  serializeLicitacaoFilters,
  SORT_OPTIONS,
  type LicitacaoSearchFilters,
  type LicitacaoSort,
} from "@/lib/licitacoes/search-params";
import { SaveFilterDialog } from "./save-filter-dialog";

interface SearchHeaderProps {
  filters: LicitacaoSearchFilters;
  total: number;
  expandedSynonyms?: string[];
  smartWarning?: string | null;
  onOpenMobileFilters?: () => void;
}

export function SearchHeader({
  filters,
  total,
  expandedSynonyms = [],
  smartWarning = null,
  onOpenMobileFilters,
}: SearchHeaderProps) {
  const router = useRouter();
  const [query, setQuery] = useState(filters.q);
  const [excludeInput, setExcludeInput] = useState("");
  const [excludeTerms, setExcludeTerms] = useState<string[]>(filters.exclude);
  const [saveOpen, setSaveOpen] = useState(false);

  const navigate = (next: Partial<LicitacaoSearchFilters>) => {
    const qs = serializeLicitacaoFilters({
      ...filters,
      ...next,
      page: 1,
    });
    router.push(qs ? `/buscar?${qs}` : "/buscar");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pendingExclude = excludeInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const mergedExclude = Array.from(
      new Set([...excludeTerms, ...pendingExclude]),
    );
    setExcludeTerms(mergedExclude);
    setExcludeInput("");
    navigate({ q: query.trim(), exclude: mergedExclude });
  };

  const handleAddExclude = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && excludeInput.trim()) {
      e.preventDefault();
      const term = excludeInput.trim().replace(/^-/, "");
      if (term && !excludeTerms.includes(term)) {
        const next = [...excludeTerms, term];
        setExcludeTerms(next);
        setExcludeInput("");
        navigate({ exclude: next });
      }
    }
  };

  const handleRemoveExclude = (term: string) => {
    const next = excludeTerms.filter((t) => t !== term);
    setExcludeTerms(next);
    navigate({ exclude: next });
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por objeto, órgão, município ou -termo para excluir..."
              className="pl-9"
            />
          </div>

          <div className="flex gap-2">
            <Button type="submit" variant="primary" className="flex-1 md:flex-none">
              <Search className="h-4 w-4" />
              Buscar
            </Button>

            {onOpenMobileFilters && (
              <Button
                type="button"
                variant="outline"
                onClick={onOpenMobileFilters}
                className="lg:hidden"
              >
                <Filter className="h-4 w-4" />
                Filtros
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-[200px] flex-1 items-center gap-2">
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
              Excluir termos:
            </span>
            <Input
              value={excludeInput}
              onChange={(e) => setExcludeInput(e.target.value)}
              onKeyDown={handleAddExclude}
              placeholder="Ex.: locação (Enter)"
              className="h-8 max-w-[220px] text-xs"
            />
            {excludeTerms.map((term) => (
              <span
                key={term}
                className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700"
              >
                -{term}
                <button
                  type="button"
                  onClick={() => handleRemoveExclude(term)}
                  className="hover:text-rose-900 cursor-pointer"
                  aria-label={`Remover exclusão ${term}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Select
              value={filters.sort}
              onValueChange={(value) => navigate({ sort: value as LicitacaoSort })}
            >
              <SelectTrigger className="h-8 w-[180px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={() => setSaveOpen(true)}
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              Salvar filtro
            </Button>
          </div>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs text-slate-500">
        <span>
          <strong className="font-semibold text-slate-800">{total}</strong>{" "}
          {total === 1 ? "licitação encontrada" : "licitações encontradas"}
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate({ smart: !filters.smart })}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
              filters.smart
                ? "border-blue-300 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
            )}
          >
            <Sparkles className="h-3 w-3" />
            Busca inteligente (IA): {filters.smart ? "ON" : "OFF"}
          </button>
        </div>
      </div>

      {filters.smart && expandedSynonyms.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-blue-100 bg-blue-50/50 px-3 py-1.5 text-[11px] text-blue-800">
          <span className="font-semibold">Sinônimos expandidos:</span>
          {expandedSynonyms.map((syn) => (
            <span
              key={syn}
              className="rounded-full bg-white px-2 py-0.5 border border-blue-200"
            >
              {syn}
            </span>
          ))}
        </div>
      )}

      {filters.smart && smartWarning && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-800">
          {smartWarning}
        </div>
      )}

      <SaveFilterDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        filters={{
          ...filters,
          q: query,
          exclude: excludeTerms,
        }}
      />
    </div>
  );
}
