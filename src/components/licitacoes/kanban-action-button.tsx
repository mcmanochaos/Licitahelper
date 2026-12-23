"use client";

import React, { useState } from "react";
import Link from "next/link";
import { KanbanSquare, Loader2, Star } from "lucide-react";
import type { OportunidadeStatus } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { OPORTUNIDADE_STATUS_META } from "@/lib/constants/gestao";
import { cn } from "@/lib/utils";

interface KanbanActionButtonProps {
  licitacaoId: string;
  initialOportunidadeId: string | null;
  initialStatus: OportunidadeStatus | null;
  initialFavorito: boolean;
  compact?: boolean;
}

export function KanbanActionButton({
  licitacaoId,
  initialOportunidadeId,
  initialStatus,
  initialFavorito,
  compact = false,
}: KanbanActionButtonProps) {
  const [opId, setOpId] = useState<string | null>(initialOportunidadeId);
  const [status, setStatus] = useState<OportunidadeStatus | null>(initialStatus);
  const [favorito, setFavorito] = useState(initialFavorito);
  const [loading, setLoading] = useState<"kanban" | "fav" | null>(null);

  const handleSendToKanban = async () => {
    setLoading("kanban");
    try {
      const res = await fetch("/api/oportunidades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ licitacaoId, status: "TRIAGEM" }),
      });
      if (!res.ok) throw new Error("Falha ao enviar para o Kanban");
      const data = await res.json();
      setOpId(data.id);
      setStatus(data.status);
      setFavorito(Boolean(data.favorito));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(null);
    }
  };

  const handleToggleFavorito = async () => {
    setLoading("fav");
    try {
      if (!opId) {
        const res = await fetch("/api/oportunidades", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            licitacaoId,
            status: "TRIAGEM",
            favorito: true,
          }),
        });
        if (!res.ok) throw new Error("Falha ao favoritar");
        const data = await res.json();
        setOpId(data.id);
        setStatus(data.status);
        setFavorito(true);
      } else {
        const nextFav = !favorito;
        const res = await fetch(`/api/oportunidades/${opId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ favorito: nextFav }),
        });
        if (!res.ok) throw new Error("Falha ao atualizar favorito");
        setFavorito(nextFav);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(null);
    }
  };

  const statusMeta = status ? OPORTUNIDADE_STATUS_META[status] : null;

  return (
    <div className="inline-flex items-center gap-1.5">
      <Button
        type="button"
        variant="outline"
        size={compact ? "icon-sm" : "sm"}
        onClick={handleToggleFavorito}
        disabled={loading !== null}
        title={favorito ? "Remover dos favoritos" : "Favoritar (salva em Triagem)"}
        className={cn(
          favorito && "border-amber-300 bg-amber-50 text-amber-600 hover:bg-amber-100",
        )}
      >
        {loading === "fav" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Star
            className={cn(
              "h-3.5 w-3.5",
              favorito ? "fill-amber-500 text-amber-500" : "text-slate-400",
            )}
          />
        )}
        {!compact && <span className="sr-only sm:not-sr-only">{favorito ? "Favorito" : "Favoritar"}</span>}
      </Button>

      {opId && statusMeta ? (
        <Button asChild variant="outline" size="sm" className={cn("h-7 text-xs border", statusMeta.badgeClass)}>
          <Link href={`/kanban?open=${opId}`}>
            <KanbanSquare className="h-3.5 w-3.5" />
            <span>No Kanban · {statusMeta.label}</span>
          </Link>
        </Button>
      ) : (
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={handleSendToKanban}
          disabled={loading !== null}
          className="h-7 text-xs"
        >
          {loading === "kanban" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <KanbanSquare className="h-3.5 w-3.5" />
          )}
          <span>Enviar para Kanban</span>
        </Button>
      )}
    </div>
  );
}
