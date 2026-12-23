"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  KanbanSquare,
  List,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import type { AgendaItem } from "@/lib/agenda/queries";
import {
  EVENTO_TIPO_META,
  OPORTUNIDADE_STATUS_META,
} from "@/lib/constants/gestao";
import { formatDateTimePtBr } from "@/lib/licitacoes/format";
import { cn } from "@/lib/utils";

interface AgendaViewProps {
  initialItems: AgendaItem[];
}

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function AgendaView({ initialItems }: AgendaViewProps) {
  const [items, setItems] = useState<AgendaItem[]>(initialItems);
  const [view, setView] = useState<"lista" | "calendario">("lista");
  const [includeEncerradas, setIncludeEncerradas] = useState(false);

  const now = new Date();
  const [currentMonth, setCurrentMonth] = useState(
    () => new Date(now.getFullYear(), now.getMonth(), 1),
  );

  const reload = async (include: boolean) => {
    const res = await fetch(
      `/api/agenda?includeEncerradas=${include ? "true" : "false"}`,
    );
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
    }
  };

  const handleToggleEncerradas = async (checked: boolean) => {
    setIncludeEncerradas(checked);
    await reload(checked);
  };

  const handleToggleConcluido = async (item: AgendaItem) => {
    if (!item.eventoId) return;
    const next = !item.concluido;
    setItems((prev) =>
      prev.map((it) => (it.id === item.id ? { ...it, concluido: next } : it)),
    );
    await fetch(
      `/api/oportunidades/${item.oportunidadeId}/eventos/${item.eventoId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ concluido: next }),
      },
    );
  };

  const monthLabel = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(currentMonth);

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: { date: Date | null; key: string; dayItems: AgendaItem[] }[] = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ date: null, key: `empty-${i}`, dayItems: [] });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      const dayItems = items.filter((item) => {
        const dt = new Date(item.dataHora);
        return (
          dt.getFullYear() === year &&
          dt.getMonth() === month &&
          dt.getDate() === d
        );
      });
      cells.push({ date, key: `${year}-${month}-${d}`, dayItems });
    }
    return cells;
  }, [currentMonth, items]);

  return (
    <div className="mx-auto max-w-[1200px] space-y-5 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Agenda de Prazos e Aberturas
          </h1>
          <p className="text-xs text-slate-500">
            Visão consolidada das datas de abertura de propostas ativas e
            eventos cadastrados nas oportunidades do Kanban.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <Checkbox
              checked={includeEncerradas}
              onCheckedChange={(v) => handleToggleEncerradas(Boolean(v))}
            />
            Incluir ganhas/perdidas
          </label>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setView("lista")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer",
                view === "lista"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100",
              )}
            >
              <List className="h-3.5 w-3.5" />
              Lista
            </button>
            <button
              type="button"
              onClick={() => setView("calendario")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer",
                view === "calendario"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100",
              )}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Calendário
            </button>
          </div>
        </div>
      </div>

      {view === "lista" ? (
        items.length === 0 ? (
          <Card className="p-12 text-center text-sm text-slate-500">
            Nenhum prazo ou evento futuro encontrado.
          </Card>
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => {
              const tipoMeta = EVENTO_TIPO_META[item.tipo];
              const opMeta = OPORTUNIDADE_STATUS_META[item.oportunidadeStatus];
              const isPast = new Date(item.dataHora).getTime() < Date.now();

              return (
                <Card
                  key={item.id}
                  className={cn(
                    "p-4 flex flex-wrap items-center justify-between gap-4",
                    isPast && !item.concluido && "border-amber-200 bg-amber-50/20",
                  )}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {item.eventoId ? (
                      <Checkbox
                        checked={item.concluido}
                        onCheckedChange={() => handleToggleConcluido(item)}
                        className="mt-1"
                      />
                    ) : (
                      <span className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                        <CalendarDays className="h-2.5 w-2.5" />
                      </span>
                    )}

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                            tipoMeta.badgeClass,
                          )}
                        >
                          {tipoMeta.label}
                        </span>
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-[10px] font-medium",
                            opMeta.badgeClass,
                          )}
                        >
                          {opMeta.label}
                        </span>
                        <span className="text-xs font-semibold text-slate-800">
                          {formatDateTimePtBr(item.dataHora)}
                        </span>
                      </div>

                      <h3
                        className={cn(
                          "text-sm font-semibold text-slate-900",
                          item.concluido && "line-through text-slate-400",
                        )}
                      >
                        {item.titulo}
                      </h3>

                      <p className="text-xs text-slate-500">
                        {item.orgao} · {item.uf} · {item.modalidade}
                      </p>
                    </div>
                  </div>

                  <Button asChild variant="outline" size="sm" className="text-xs shrink-0">
                    <Link href={`/kanban?open=${item.oportunidadeId}`}>
                      <KanbanSquare className="h-3.5 w-3.5" />
                      Abrir no Kanban
                    </Link>
                  </Button>
                </Card>
              );
            })}
          </div>
        )
      ) : (
        <Card className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setCurrentMonth(
                  (m) => new Date(m.getFullYear(), m.getMonth() - 1, 1),
                )
              }
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <h2 className="text-sm font-semibold capitalize text-slate-900">
              {monthLabel}
            </h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setCurrentMonth(
                  (m) => new Date(m.getFullYear(), m.getMonth() + 1, 1),
                )
              }
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((cell) => (
              <div
                key={cell.key}
                className={cn(
                  "min-h-[92px] rounded-md border p-1.5",
                  cell.date
                    ? "border-slate-200 bg-white"
                    : "border-transparent bg-slate-50/50",
                )}
              >
                {cell.date && (
                  <>
                    <div className="text-[11px] font-medium text-slate-500">
                      {cell.date.getDate()}
                    </div>
                    <div className="mt-1 space-y-1">
                      {cell.dayItems.map((ev) => {
                        const tipoMeta = EVENTO_TIPO_META[ev.tipo];
                        return (
                          <Link
                            key={ev.id}
                            href={`/kanban?open=${ev.oportunidadeId}`}
                            className={cn(
                              "block truncate rounded border px-1.5 py-0.5 text-[10px] font-medium",
                              tipoMeta.badgeClass,
                            )}
                            title={`${ev.titulo} — ${ev.orgao}`}
                          >
                            {ev.titulo}
                          </Link>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
