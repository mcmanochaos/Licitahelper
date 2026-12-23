"use client";

import React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Calendar,
  CheckSquare,
  Clock,
  GripVertical,
  MessageSquare,
  Star,
} from "lucide-react";
import {
  OPORTUNIDADE_PRIORIDADE_META,
} from "@/lib/constants/gestao";
import { ScoreBadge } from "@/components/inteligencia/score-badge";
import { formatCurrencyBRL, getDeadlineInfo } from "@/lib/licitacoes/format";
import type { OportunidadeCardData } from "@/lib/oportunidades/queries";
import { cn } from "@/lib/utils";

interface KanbanCardProps {
  card: OportunidadeCardData;
  onOpen: (card: OportunidadeCardData) => void;
  onToggleFavorito: (card: OportunidadeCardData) => void;
  isDraggingOverlay?: boolean;
}

export function KanbanCard({
  card,
  onOpen,
  onToggleFavorito,
  isDraggingOverlay = false,
}: KanbanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    data: { type: "card", status: card.status },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const prioridadeMeta = OPORTUNIDADE_PRIORIDADE_META[card.prioridade];
  const aberturaInfo = getDeadlineInfo(
    card.licitacao.dataAberturaProposta ?? card.licitacao.dataEncerramentoProposta,
  );
  const valorExibido = card.valorProposta ?? card.licitacao.valorEstimado;

  return (
    <div
      ref={isDraggingOverlay ? undefined : setNodeRef}
      style={isDraggingOverlay ? undefined : style}
      onClick={() => onOpen(card)}
      className={cn(
        "group relative cursor-pointer rounded-lg border border-slate-200 bg-white p-3 shadow-xs transition-all hover:border-blue-300 hover:shadow-sm",
        isDragging && "opacity-35 ring-2 ring-blue-400",
        isDraggingOverlay && "rotate-1 shadow-xl ring-2 ring-blue-500 cursor-grabbing",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            {...(isDraggingOverlay ? {} : attributes)}
            {...(isDraggingOverlay ? {} : listeners)}
            onClick={(e) => e.stopPropagation()}
            className="text-slate-300 hover:text-slate-500 cursor-grab active:cursor-grabbing shrink-0"
            aria-label="Arrastar card"
          >
            <GripVertical className="h-4 w-4" />
          </button>
          <span
            className={cn(
              "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
              prioridadeMeta.badgeClass,
            )}
          >
            {prioridadeMeta.label}
          </span>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
            {card.licitacao.uf}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorito(card);
          }}
          className="text-slate-300 hover:text-amber-500 cursor-pointer shrink-0"
          aria-label={card.favorito ? "Remover favorito" : "Favoritar"}
        >
          <Star
            className={cn(
              "h-4 w-4",
              card.favorito && "fill-amber-400 text-amber-500",
            )}
          />
        </button>
      </div>

      <h4 className="mt-2 line-clamp-1 text-xs font-semibold text-slate-900">
        {card.licitacao.razaoSocialOrgao}
      </h4>

      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
        {card.licitacao.objeto}
      </p>

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-900 tabular-nums">
          {formatCurrencyBRL(valorExibido)}
          {card.valorProposta && (
            <span className="ml-1 text-[10px] font-normal text-blue-600">
              prop.
            </span>
          )}
        </span>
        {card.goNoGo && <ScoreBadge score={card.goNoGo} compact />}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
            aberturaInfo.badgeClass,
          )}
        >
          <Clock className="h-2.5 w-2.5" />
          {aberturaInfo.label}
        </span>

        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          {card.contadores.checklistTotal > 0 && (
            <span className="inline-flex items-center gap-0.5" title="Checklist">
              <CheckSquare className="h-3 w-3" />
              {card.contadores.checklistProntos}/{card.contadores.checklistTotal}
            </span>
          )}
          {card.contadores.notas > 0 && (
            <span className="inline-flex items-center gap-0.5" title="Notas">
              <MessageSquare className="h-3 w-3" />
              {card.contadores.notas}
            </span>
          )}
          {card.contadores.eventos > 0 && (
            <span className="inline-flex items-center gap-0.5" title="Prazos">
              <Calendar className="h-3 w-3" />
              {card.contadores.eventos}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
