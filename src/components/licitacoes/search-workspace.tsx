"use client";

import React, { useState } from "react";
import type { FiltroSalvo } from "@/db/schema";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { LicitacaoSearchFilters } from "@/lib/licitacoes/search-params";
import { FilterSidebar } from "./filter-sidebar";
import { SearchHeader } from "./search-header";

interface SearchControlsClientProps {
  filters: LicitacaoSearchFilters;
  savedFilters: FiltroSalvo[];
  total: number;
  expandedSynonyms?: string[];
  smartWarning?: string | null;
  children: React.ReactNode;
}

export function SearchWorkspace({
  filters,
  savedFilters,
  total,
  expandedSynonyms = [],
  smartWarning = null,
  children,
}: SearchControlsClientProps) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-20 rounded-xl border border-slate-200 bg-white p-4 shadow-xs max-h-[calc(100vh-6rem)] overflow-y-auto">
            <FilterSidebar filters={filters} savedFilters={savedFilters} />
          </div>
        </aside>

        <section className="min-w-0 space-y-4">
          <SearchHeader
            filters={filters}
            total={total}
            expandedSynonyms={expandedSynonyms}
            smartWarning={smartWarning}
            onOpenMobileFilters={() => setMobileFiltersOpen(true)}
          />
          {children}
        </section>
      </div>

      <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
        <SheetContent side="left" className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Filtros de busca</SheetTitle>
          </SheetHeader>
          <div className="p-5">
            <FilterSidebar
              filters={filters}
              savedFilters={savedFilters}
              onAfterApply={() => setMobileFiltersOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
