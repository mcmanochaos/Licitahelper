"use client";

import React, { useState } from "react";
import { AlertTriangle, Gauge } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ScoreGoNoGoResult } from "@/lib/inteligencia/score";
import { cn } from "@/lib/utils";

interface ScoreBadgeProps {
  score: ScoreGoNoGoResult;
  compact?: boolean;
}

export function ScoreBadge({ score, compact = false }: ScoreBadgeProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        title={
          score.alertaCertidaoTexto
            ? `Score Go/No-Go · Alerta: ${score.alertaCertidaoTexto}`
            : "Ver detalhamento do Score Go/No-Go"
        }
        className={cn(
          "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap transition-opacity hover:opacity-85 cursor-pointer",
          score.badgeClass,
          compact && "text-[10px] px-1.5",
        )}
      >
        <Gauge className={cn("h-3 w-3", compact && "h-2.5 w-2.5")} />
        <span>
          {score.score}% · {score.label}
        </span>
        {score.temAlertaCertidao && (
          <AlertTriangle className="h-3 w-3 text-red-600" />
        )}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-w-md"
          onClick={(e) => e.stopPropagation()}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Score Go/No-Go
              <span
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                  score.badgeClass,
                )}
              >
                {score.score}% · {score.label}
              </span>
            </DialogTitle>
            <DialogDescription>
              Avaliação automática cruzando o objeto da licitação, seu Perfil da
              Empresa e a saúde do Cofre de Documentos.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2.5 pt-1">
            {score.breakdown.map((item) => (
              <div
                key={item.criterio}
                className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-800">
                    {item.criterio}
                  </div>
                  <div className="text-slate-500">{item.detalhe}</div>
                </div>
                <span
                  className={cn(
                    "font-semibold tabular-nums whitespace-nowrap",
                    item.pontos > 0 && item.tipo === "positivo"
                      ? "text-emerald-700"
                      : item.pontos < 0 || item.tipo === "negativo"
                        ? "text-rose-700"
                        : "text-slate-600",
                  )}
                >
                  {item.pontos > 0 ? `+${item.pontos}` : item.pontos}
                  {item.maxPontos > 0 ? `/${item.maxPontos}` : ""}
                </span>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
