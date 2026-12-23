"use client";

import React, { useState } from "react";
import { Calendar, Loader2, Plus, Trash2 } from "lucide-react";
import type { OportunidadeEvento, OportunidadeEventoTipo } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EVENTO_TIPO_META } from "@/lib/constants/gestao";
import { formatDateTimePtBr } from "@/lib/licitacoes/format";
import { cn } from "@/lib/utils";

interface PrazosTabProps {
  oportunidadeId: string;
  dataAberturaProposta: string | null;
  eventos: OportunidadeEvento[];
  onChanged: () => void;
}

export function PrazosTab({
  oportunidadeId,
  dataAberturaProposta,
  eventos,
  onChanged,
}: PrazosTabProps) {
  const [titulo, setTitulo] = useState("");
  const [tipo, setTipo] = useState<OportunidadeEventoTipo>("ESCLARECIMENTO");
  const [dataHora, setDataHora] = useState("");
  const [adding, setAdding] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || !dataHora) return;
    setAdding(true);
    try {
      await fetch(`/api/oportunidades/${oportunidadeId}/eventos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titulo: titulo.trim(),
          tipo,
          dataHora: new Date(dataHora).toISOString(),
        }),
      });
      setTitulo("");
      setDataHora("");
      onChanged();
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (ev: OportunidadeEvento) => {
    await fetch(`/api/oportunidades/${oportunidadeId}/eventos/${ev.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ concluido: !ev.concluido }),
    });
    onChanged();
  };

  const handleDelete = async (evId: string) => {
    await fetch(`/api/oportunidades/${oportunidadeId}/eventos/${evId}`, {
      method: "DELETE",
    });
    onChanged();
  };

  return (
    <div className="space-y-4">
      {dataAberturaProposta && (
        <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-blue-800">
            <Calendar className="h-4 w-4" />
            Abertura oficial da proposta
          </span>
          <strong className="text-blue-900">
            {formatDateTimePtBr(dataAberturaProposta)}
          </strong>
        </div>
      )}

      <form
        onSubmit={handleAdd}
        className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3"
      >
        <Input
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder="Ex.: Limite para pedido de esclarecimento"
          className="h-8 bg-white text-xs"
        />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[160px_minmax(0,1fr)_auto]">
          <Select
            value={tipo}
            onValueChange={(v) => setTipo(v as OportunidadeEventoTipo)}
          >
            <SelectTrigger className="h-8 bg-white text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(EVENTO_TIPO_META).map(([key, meta]) => (
                <SelectItem key={key} value={key}>
                  {meta.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Input
            type="datetime-local"
            value={dataHora}
            onChange={(e) => setDataHora(e.target.value)}
            className="h-8 bg-white text-xs"
          />

          <Button
            type="submit"
            variant="primary"
            size="sm"
            className="h-8 text-xs"
            disabled={adding || !titulo.trim() || !dataHora}
          >
            {adding ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            Adicionar
          </Button>
        </div>
      </form>

      {eventos.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-400">
          Nenhum prazo ou evento adicional cadastrado.
        </p>
      ) : (
        <div className="space-y-2">
          {eventos.map((ev) => {
            const meta = EVENTO_TIPO_META[ev.tipo];
            return (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Checkbox
                    checked={ev.concluido}
                    onCheckedChange={() => handleToggle(ev)}
                    className="mt-0.5"
                  />
                  <div className="min-w-0">
                    <p
                      className={cn(
                        "text-xs font-medium text-slate-800",
                        ev.concluido && "line-through text-slate-400",
                      )}
                    >
                      {ev.titulo}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                          meta.badgeClass,
                        )}
                      >
                        {meta.label}
                      </span>
                      <span>{formatDateTimePtBr(ev.dataHora)}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(ev.id)}
                  className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                  aria-label="Remover evento"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
