"use client";

import React from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import type { OportunidadeStatus } from "@/db/schema";
import { formatCurrencyBRL } from "@/lib/licitacoes/format";
import type { OportunidadeCardData } from "@/lib/oportunidades/queries";
import { cn } from "@/lib/utils";
import { KanbanCard } from "./kanban-card";

interface KanbanColumnProps {
  id: OportunidadeStatus;
  label: string;
  colorClass: string;
  headerBg: string;
  cards: OportunidadeCardData[];
  onOpenCard: (card: OportunidadeCardData) => void;
  onToggleFavorito: (card: OportunidadeCardData) => void;
}

export function KanbanColumn({
  id,
  label,
  colorClass,
  headerBg,
  cards,
  onOpenCard,
  onToggleFavorito,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id,
    data: { type: "column", status: id },
  });

  const totalValor = cards.reduce((acc, card) => {
    const raw = card.valorProposta ?? card.licitacao.valorEstimado;
    const num = raw ? Number(raw) : 0;
    return acc + (Number.isFinite(num) ? num : 0);
  }, 0);

  return (
    <div
      className={cn(
        "flex h-full min-h-[420px] w-[290px] shrink-0 flex-col rounded-xl border border-slate-200 border-t-4 bg-slate-100/70",
        colorClass,
        isOver && "border-blue-400 bg-blue-50/40",
      )}
    >
      <div className={cn("rounded-t-lg border-b border-slate-200 px-3 py-2.5", headerBg)}>
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-800">
            {label}
          </h3>
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-semibold text-slate-700 shadow-xs">
            {cards.length}
          </span>
        </div>
        {totalValor > 0 && (
          <p className="mt-1 text-[11px] font-medium text-slate-500 tabular-nums">
            {formatCurrencyBRL(totalValor)}
          </p>
        )}
      </div>

      <div ref={setNodeRef} className="flex-1 space-y-2.5 p-2.5 overflow-y-auto">
        <SortableContext
          items={cards.map((c) => c.id)}
          strategy={verticalListSortingStrategy}
        >
          {cards.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300/80 px-3 py-6 text-center text-xs text-slate-400">
              Arraste um card para cá
            </div>
          ) : (
            cards.map((card) => (
              <KanbanCard
                key={card.id}
                card={card}
                onOpen={onOpenCard}
                onToggleFavorito={onToggleFavorito}
              />
            ))
          )}
        </SortableContext>
      </div>
    </div>
  );
}
