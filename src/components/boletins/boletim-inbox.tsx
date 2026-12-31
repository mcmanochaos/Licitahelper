"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ExternalLink,
  Loader2,
  Mail,
  Plus,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import type { Boletim, BoletimSlot } from "@/db/schema";
import { AnaliseEditalPanel } from "@/components/ai/analise-edital-panel";
import { ScoreBadge } from "@/components/inteligencia/score-badge";
import { DeadlineBadge } from "@/components/licitacoes/deadline-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { BoletimItemView } from "@/lib/boletins/queries";
import { formatCurrencyBRL } from "@/lib/licitacoes/format";
import { cn } from "@/lib/utils";

interface BoletimInboxProps {
  initialBoletins: (Boletim & { naoLidas: number })[];
  initialItens: BoletimItemView[];
  initialNaoLidas: number;
  activeBoletimId?: string | null;
}

const SLOTS: { value: "ALL" | BoletimSlot; label: string }[] = [
  { value: "ALL", label: "Todos" },
  { value: "09H", label: "09h" },
  { value: "13H", label: "13h" },
  { value: "18H", label: "18h" },
  { value: "MANUAL", label: "Manual" },
];

export function BoletimInbox({
  initialBoletins,
  initialItens,
  initialNaoLidas,
  activeBoletimId = null,
}: BoletimInboxProps) {
  const router = useRouter();
  const [itens, setItens] = useState<BoletimItemView[]>(initialItens);
  const [boletins, setBoletins] = useState(initialBoletins);
  const [naoLidas, setNaoLidas] = useState(initialNaoLidas);
  const [slotFilter, setSlotFilter] = useState<"ALL" | BoletimSlot>("ALL");
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);

  const [drawerItem, setDrawerItem] = useState<BoletimItemView | null>(null);

  const reload = async () => {
    const qs = activeBoletimId ? `?boletimId=${activeBoletimId}` : "";
    const res = await fetch(`/api/boletins${qs}`);
    if (res.ok) {
      const data = await res.json();
      setBoletins(data.boletins ?? []);
      setItens(data.itens ?? []);
      setNaoLidas(Number(data.naoLidas ?? 0));
    }
    window.dispatchEvent(new Event("licitahelper:notifications-updated"));
    router.refresh();
  };

  const handleGerarAgora = async () => {
    setGenerating(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/boletins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slot: "MANUAL" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao gerar boletim");
      await reload();
      setFeedback(
        data.boletim.totalNovas > 0
          ? `Boletim gerado com ${data.boletim.totalNovas} nova(s) licitação(ões)!${
              data.warning ? ` (${data.warning})` : ""
            }`
          : `Nenhuma licitação nova desde o último boletim.${
              data.warning ? ` (${data.warning})` : ""
            }`,
      );
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "Erro ao gerar boletim.",
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleMarcarLido = async (item: BoletimItemView) => {
    setBusyItemId(item.id);
    try {
      const next = !item.lido;
      const res = await fetch(`/api/boletins/itens/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lido: next }),
      });
      if (res.ok) {
        setItens((prev) =>
          prev.map((i) => (i.id === item.id ? { ...i, lido: next } : i)),
        );
        setNaoLidas((n) => (next ? Math.max(0, n - 1) : n + 1));
        router.refresh();
      }
    } finally {
      setBusyItemId(null);
    }
  };

  const handleDescartar = async (item: BoletimItemView) => {
    setBusyItemId(item.id);
    try {
      const res = await fetch(`/api/boletins/itens/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ descartado: true, lido: true }),
      });
      if (res.ok) {
        setItens((prev) => prev.filter((i) => i.id !== item.id));
        if (!item.lido) setNaoLidas((n) => Math.max(0, n - 1));
        router.refresh();
      }
    } finally {
      setBusyItemId(null);
    }
  };

  const handleFavoritar = async (item: BoletimItemView) => {
    setBusyItemId(item.id);
    try {
      const nextFav = !item.oportunidadeFavorito;
      if (!item.oportunidadeId) {
        const res = await fetch("/api/oportunidades", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            licitacaoId: item.licitacaoId,
            status: "TRIAGEM",
            favorito: true,
          }),
        });
        if (res.ok) {
          const op = await res.json();
          setItens((prev) =>
            prev.map((i) =>
              i.id === item.id
                ? {
                    ...i,
                    oportunidadeId: op.id,
                    oportunidadeStatus: op.status,
                    oportunidadeFavorito: true,
                  }
                : i,
            ),
          );
        }
      } else {
        const res = await fetch(`/api/oportunidades/${item.oportunidadeId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ favorito: nextFav }),
        });
        if (res.ok) {
          setItens((prev) =>
            prev.map((i) =>
              i.id === item.id ? { ...i, oportunidadeFavorito: nextFav } : i,
            ),
          );
        }
      }
    } finally {
      setBusyItemId(null);
    }
  };

  const visibleItens = useMemo(() => {
    return itens.filter((item) => {
      if (slotFilter !== "ALL" && item.boletimSlot !== slotFilter) return false;
      if (onlyUnread && item.lido) return false;
      return true;
    });
  }, [itens, slotFilter, onlyUnread]);

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 px-4 py-6 sm:px-6">
      {/* Topo com contador gigante */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="flex h-16 min-w-16 flex-col items-center justify-center rounded-xl bg-blue-600 px-3 text-white shadow-sm">
            <span
              data-testid="boletim-unread-big"
              className="text-3xl font-bold leading-none tabular-nums"
            >
              {naoLidas}
            </span>
            <span className="mt-1 text-[10px] font-medium uppercase tracking-wide opacity-90">
              Não lidas
            </span>
          </div>
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <Mail className="h-5 w-5 text-blue-600" />
              {activeBoletimId ? "Boletim Selecionado" : "Boletins de Licitações"}
            </h1>
            <p className="text-xs text-slate-500">
              Edições automáticas às <strong>09h</strong>, <strong>13h</strong> e{" "}
              <strong>18h</strong> (America/Sao_Paulo). Triagem rápida em 1
              clique.
            </p>
            {activeBoletimId && (
              <Link
                href="/boletim"
                className="mt-1 inline-block text-xs font-medium text-blue-600 hover:underline"
              >
                ← Ver todos os boletins
              </Link>
            )}
          </div>
        </div>

        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={handleGerarAgora}
          disabled={generating}
        >
          {generating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          Gerar boletim agora (teste)
        </Button>
      </div>

      {feedback && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs text-blue-800">
          {feedback}
        </div>
      )}

      {/* Filtros por slot + histórico */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {SLOTS.map((s) => (
            <button
              key={s.value}
              type="button"
              onClick={() => setSlotFilter(s.value)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                slotFilter === s.value
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100",
              )}
            >
              {s.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setOnlyUnread((u) => !u)}
            className={cn(
              "ml-2 rounded-full border px-3 py-1 text-xs font-medium cursor-pointer",
              onlyUnread
                ? "border-blue-300 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100",
            )}
          >
            Só não lidas
          </button>
        </div>

        {boletins.length > 0 && !activeBoletimId && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            <span>Edições recentes:</span>
            {boletins.slice(0, 4).map((b) => (
              <Link
                key={b.id}
                href={`/boletim/${b.id}`}
                className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700"
              >
                {b.dataReferencia} · {b.slot} ({b.naoLidas}/{b.totalNovas})
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Lista de itens */}
      {visibleItens.length === 0 ? (
        <Card className="p-12 text-center text-sm text-slate-500">
          Nenhum item pendente neste filtro. Clique em{" "}
          <strong>Gerar boletim agora (teste)</strong> para capturar novas
          licitações.
        </Card>
      ) : (
        <div className="space-y-2.5">
          {visibleItens.map((item) => (
            <Card
              key={item.id}
              className={cn(
                "p-4 transition-all",
                !item.lido && "border-l-4 border-l-blue-600 bg-white",
                item.lido && "bg-slate-50/70 opacity-85",
              )}
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className="text-[10px]">
                      {item.boletimData} · {item.boletimSlot}
                    </Badge>
                    <Badge variant="info" className="text-[10px]">
                      {item.licitacao.modalidade}
                    </Badge>
                    <DeadlineBadge target={item.licitacao.dataEncerramentoProposta} />
                    <ScoreBadge score={item.goNoGo} compact />
                    {item.regraNome && (
                      <Badge variant="secondary" className="text-[10px]">
                        Regra: {item.regraNome}
                      </Badge>
                    )}
                    {item.familia && (
                      <Badge variant="secondary" className="text-[10px]">
                        {item.familia}
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 text-xs">
                    <Link
                      href={`/licitacoes/${item.licitacaoId}`}
                      className="font-semibold text-slate-900 hover:text-blue-700 hover:underline"
                    >
                      {item.licitacao.razaoSocialOrgao}
                    </Link>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600">
                      {item.licitacao.municipio
                        ? `${item.licitacao.municipio} - ${item.licitacao.uf}`
                        : item.licitacao.uf}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-semibold text-slate-800">
                      {formatCurrencyBRL(item.licitacao.valorEstimado)}
                    </span>
                  </div>

                  <p className="line-clamp-2 text-xs text-slate-600">
                    {item.licitacao.objeto}
                  </p>
                  {item.motivos.length > 0 && (
                    <p className="text-[11px] text-emerald-700">
                      Entrou porque: {item.motivos.join(" · ")}
                    </p>
                  )}
                </div>

                {/* 4 ações rápidas de 1 clique na linha */}
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyItemId === item.id}
                    onClick={() => handleFavoritar(item)}
                    className={cn(
                      "h-8 text-xs",
                      item.oportunidadeFavorito &&
                        "border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100",
                    )}
                    title="Favoritar e enviar para Gerenciar/Kanban"
                  >
                    <Star
                      className={cn(
                        "h-3.5 w-3.5",
                        item.oportunidadeFavorito &&
                          "fill-amber-400 text-amber-500",
                      )}
                    />
                    {item.oportunidadeFavorito ? "Favorita" : "Favoritar"}
                  </Button>

                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => setDrawerItem(item)}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Resumo do Edital
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyItemId === item.id}
                    onClick={() => handleMarcarLido(item)}
                    className="h-8 text-xs"
                    title={item.lido ? "Marcar como não lido" : "Marcar como lido"}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {item.lido ? "Lido" : "Marcar lido"}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={busyItemId === item.id}
                    onClick={() => handleDescartar(item)}
                    className="h-8 w-8 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    title="Descartar do boletim"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Drawer lateral: Resumo do Edital + Pergunte ao Edital sem sair do boletim */}
      <Sheet
        open={Boolean(drawerItem)}
        onOpenChange={(o) => !o && setDrawerItem(null)}
      >
        <SheetContent side="right" className="overflow-y-auto p-0">
          {drawerItem && (
            <>
              <SheetHeader>
                <SheetTitle className="line-clamp-2 pr-4">
                  {drawerItem.licitacao.razaoSocialOrgao}
                </SheetTitle>
                <SheetDescription>
                  {drawerItem.licitacao.modalidade} · {drawerItem.licitacao.uf} ·{" "}
                  {formatCurrencyBRL(drawerItem.licitacao.valorEstimado)}
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-4 p-5">
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline" size="sm" className="h-7 text-xs">
                    <Link href={`/licitacoes/${drawerItem.licitacaoId}`}>
                      Abrir página completa
                    </Link>
                  </Button>
                  {drawerItem.licitacao.urlEdital && (
                    <Button
                      asChild
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-blue-600"
                    >
                      <a
                        href={drawerItem.licitacao.urlEdital}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Edital oficial <ExternalLink className="h-3 w-3" />
                      </a>
                    </Button>
                  )}
                </div>

                <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-xs text-slate-700">
                  {drawerItem.licitacao.objeto}
                </div>

                <AnaliseEditalPanel licitacaoId={drawerItem.licitacaoId} />
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
