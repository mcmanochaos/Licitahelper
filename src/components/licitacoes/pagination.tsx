"use client";

import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  serializeLicitacaoFilters,
  type LicitacaoSearchFilters,
} from "@/lib/licitacoes/search-params";

interface PaginationProps {
  filters: LicitacaoSearchFilters;
  totalPages: number;
  total: number;
}

export function Pagination({ filters, totalPages, total }: PaginationProps) {
  if (totalPages <= 1) return null;

  const pageHref = (page: number) => {
    const qs = serializeLicitacaoFilters({ ...filters, page });
    return qs ? `/buscar?${qs}` : "/buscar";
  };

  const pages: number[] = [];
  const start = Math.max(1, filters.page - 2);
  const end = Math.min(totalPages, filters.page + 2);
  for (let p = start; p <= end; p++) pages.push(p);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
      <p className="text-xs text-slate-500">
        Página <strong className="text-slate-700">{filters.page}</strong> de{" "}
        <strong className="text-slate-700">{totalPages}</strong> ({total}{" "}
        licitações)
      </p>

      <div className="flex items-center gap-1">
        <Button
          asChild={filters.page > 1}
          variant="outline"
          size="sm"
          disabled={filters.page <= 1}
        >
          {filters.page > 1 ? (
            <Link href={pageHref(filters.page - 1)}>
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </Link>
          ) : (
            <span>
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </span>
          )}
        </Button>

        {pages.map((p) => (
          <Button
            key={p}
            asChild
            variant={p === filters.page ? "default" : "outline"}
            size="sm"
            className="w-8 px-0"
          >
            <Link href={pageHref(p)}>{p}</Link>
          </Button>
        ))}

        <Button
          asChild={filters.page < totalPages}
          variant="outline"
          size="sm"
          disabled={filters.page >= totalPages}
        >
          {filters.page < totalPages ? (
            <Link href={pageHref(filters.page + 1)}>
              Próxima
              <ChevronRight className="h-4 w-4" />
            </Link>
          ) : (
            <span>
              Próxima
              <ChevronRight className="h-4 w-4" />
            </span>
          )}
        </Button>
      </div>
    </div>
  );
}
