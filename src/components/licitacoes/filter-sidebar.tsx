"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import type { FiltroSalvo } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { MODALIDADES_PNCP, UFS_BRASIL } from "@/lib/constants/pncp";
import {
  serializeLicitacaoFilters,
  type LicitacaoSearchFilters,
} from "@/lib/licitacoes/search-params";
import { cn } from "@/lib/utils";
import { SavedFiltersSection } from "./saved-filters-section";

interface FilterSidebarProps {
  filters: LicitacaoSearchFilters;
  savedFilters: FiltroSalvo[];
  onAfterApply?: () => void;
}

function addDaysStr(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function FilterSidebar({
  filters,
  savedFilters,
  onAfterApply,
}: FilterSidebarProps) {
  const router = useRouter();
  const [valorMin, setValorMin] = useState(
    filters.valorMin !== undefined ? String(filters.valorMin) : "",
  );
  const [valorMax, setValorMax] = useState(
    filters.valorMax !== undefined ? String(filters.valorMax) : "",
  );
  const [aberturaDe, setAberturaDe] = useState(filters.aberturaDe ?? "");
  const [aberturaAte, setAberturaAte] = useState(filters.aberturaAte ?? "");

  const pushFilters = (next: Partial<LicitacaoSearchFilters>) => {
    const qs = serializeLicitacaoFilters({
      ...filters,
      ...next,
      page: 1,
    });
    router.push(qs ? `/buscar?${qs}` : "/buscar");
    onAfterApply?.();
  };

  const toggleUf = (uf: string) => {
    const next = filters.ufs.includes(uf)
      ? filters.ufs.filter((u) => u !== uf)
      : [...filters.ufs, uf];
    pushFilters({ ufs: next });
  };

  const toggleModalidade = (nome: string) => {
    const next = filters.modalidades.includes(nome)
      ? filters.modalidades.filter((m) => m !== nome)
      : [...filters.modalidades, nome];
    pushFilters({ modalidades: next });
  };

  const handleApplyRanges = (e: React.FormEvent) => {
    e.preventDefault();
    pushFilters({
      valorMin: valorMin.trim() ? Number(valorMin) : undefined,
      valorMax: valorMax.trim() ? Number(valorMax) : undefined,
      aberturaDe: aberturaDe || undefined,
      aberturaAte: aberturaAte || undefined,
    });
  };

  const hasActive =
    filters.q ||
    filters.exclude.length > 0 ||
    filters.ufs.length > 0 ||
    filters.modalidades.length > 0 ||
    filters.aberturaDe ||
    filters.aberturaAte ||
    filters.valorMin !== undefined ||
    filters.valorMax !== undefined;

  const handleReset = () => {
    setValorMin("");
    setValorMax("");
    setAberturaDe("");
    setAberturaAte("");
    router.push("/buscar");
    onAfterApply?.();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900">Filtros</h2>
        {hasActive && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleReset}
            className="h-7 px-2 text-xs text-slate-500"
          >
            <RotateCcw className="h-3 w-3" />
            Limpar
          </Button>
        )}
      </div>

      <SavedFiltersSection items={savedFilters} />

      <Separator />

      {/* UF */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Estado (UF)
        </h3>
        <div className="flex flex-wrap gap-1">
          {UFS_BRASIL.map((uf) => {
            const active = filters.ufs.includes(uf);
            return (
              <button
                key={uf}
                type="button"
                onClick={() => toggleUf(uf)}
                className={cn(
                  "rounded-md border px-2 py-0.5 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100",
                )}
              >
                {uf}
              </button>
            );
          })}
        </div>
      </div>

      <Separator />

      {/* Modalidade */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Modalidade
        </h3>
        <div className="space-y-2">
          {MODALIDADES_PNCP.map((mod) => {
            const checked = filters.modalidades.includes(mod.nome);
            return (
              <label
                key={mod.codigo}
                className="flex cursor-pointer items-center gap-2 text-xs text-slate-700"
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={() => toggleModalidade(mod.nome)}
                />
                <span>{mod.nome}</span>
              </label>
            );
          })}
        </div>
      </div>

      <Separator />

      {/* Data de abertura e faixa de valor */}
      <form onSubmit={handleApplyRanges} className="space-y-4">
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Data de abertura
          </h3>
          <div className="flex flex-wrap gap-1">
            {[
              { label: "Hoje", days: 0 },
              { label: "7 dias", days: 7 },
              { label: "30 dias", days: 30 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  const from = addDaysStr(0);
                  const to = addDaysStr(preset.days);
                  setAberturaDe(from);
                  setAberturaAte(to);
                  pushFilters({ aberturaDe: from, aberturaAte: to });
                }}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="abertura-de" className="text-[11px] text-slate-500">
                De
              </Label>
              <Input
                id="abertura-de"
                type="date"
                value={aberturaDe}
                onChange={(e) => setAberturaDe(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label htmlFor="abertura-ate" className="text-[11px] text-slate-500">
                Até
              </Label>
              <Input
                id="abertura-ate"
                type="date"
                value={aberturaAte}
                onChange={(e) => setAberturaAte(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Valor estimado (R$)
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="valor-min" className="text-[11px] text-slate-500">
                Mínimo
              </Label>
              <Input
                id="valor-min"
                type="number"
                min="0"
                step="100"
                value={valorMin}
                onChange={(e) => setValorMin(e.target.value)}
                placeholder="0"
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label htmlFor="valor-max" className="text-[11px] text-slate-500">
                Máximo
              </Label>
              <Input
                id="valor-max"
                type="number"
                min="0"
                step="100"
                value={valorMax}
                onChange={(e) => setValorMax(e.target.value)}
                placeholder="Sem limite"
                className="h-8 text-xs"
              />
            </div>
          </div>
        </div>

        <Button type="submit" variant="outline" size="sm" className="w-full">
          Aplicar faixa
        </Button>
      </form>
    </div>
  );
}
