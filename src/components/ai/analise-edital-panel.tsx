"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  ClipboardPlus,
  FileUp,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  Sparkles,
} from "lucide-react";
import type { AnaliseEdital, EditalPergunta } from "@/db/schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateTimePtBr } from "@/lib/licitacoes/format";
import { cn } from "@/lib/utils";

interface AnaliseEditalPanelProps {
  licitacaoId: string;
  defaultTab?: "resumo" | "perguntas";
  onActionCompleted?: () => void;
}

const VEREDITO_STYLE: Record<string, string> = {
  PARTICIPAR: "bg-emerald-100 text-emerald-800 border-emerald-200",
  AVALIAR: "bg-amber-100 text-amber-800 border-amber-200",
  EVITAR: "bg-rose-100 text-rose-800 border-rose-200",
};

const RISCO_STYLE: Record<string, string> = {
  ALTO: "border-rose-200 bg-rose-50/70 text-rose-900",
  MEDIO: "border-amber-200 bg-amber-50/70 text-amber-900",
  BAIXO: "border-slate-200 bg-slate-50 text-slate-800",
};

const SUGGESTED_QUESTIONS = [
  "Qual o prazo de entrega após o empenho?",
  "Exige atestado de capacidade técnica de qual percentual?",
  "Aceita marca similar ou equivalente?",
  "Há exigência de amostra ou visita técnica?",
];

export function AnaliseEditalPanel({
  licitacaoId,
  defaultTab = "resumo",
  onActionCompleted,
}: AnaliseEditalPanelProps) {
  const [analise, setAnalise] = useState<AnaliseEdital | null>(null);
  const [perguntas, setPerguntas] = useState<EditalPergunta[]>([]);
  const [aiConfigured, setAiConfigured] = useState<boolean>(true);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [asking, setAsking] = useState(false);
  const [perguntaInput, setPerguntaInput] = useState("");
  const [pendingPdf, setPendingPdf] = useState<File | null>(null);
  const [actionBusy, setActionBusy] = useState<"checklist" | "agenda" | null>(
    null,
  );
  const [feedback, setFeedback] = useState<{
    kind: "ok" | "error" | "warn";
    text: string;
  } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [analiseRes, perguntasRes] = await Promise.all([
        fetch(`/api/licitacoes/${licitacaoId}/analise`),
        fetch(`/api/licitacoes/${licitacaoId}/perguntas`),
      ]);
      if (analiseRes.ok) {
        const d = await analiseRes.json();
        setAnalise(d.analise ?? null);
        setAiConfigured(Boolean(d.aiConfigured));
      }
      if (perguntasRes.ok) {
        const p = await perguntasRes.json();
        setPerguntas(p.items ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [licitacaoId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const runAnalysis = async (opts: { file?: File; force?: boolean }) => {
    setRunning(true);
    setFeedback(null);
    try {
      let res: Response;
      if (opts.file) {
        const fd = new FormData();
        fd.append("file", opts.file);
        fd.append("force", "true");
        res = await fetch(`/api/licitacoes/${licitacaoId}/analise`, {
          method: "POST",
          body: fd,
        });
      } else {
        res = await fetch(`/api/licitacoes/${licitacaoId}/analise`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ force: Boolean(opts.force) }),
        });
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          kind: res.status === 503 ? "warn" : "error",
          text: data.error ?? "Não foi possível analisar o edital.",
        });
        return;
      }

      setAnalise(data.analise);
      setFeedback({
        kind: "ok",
        text: data.fromCache
          ? "Resumo carregado do cache."
          : "Resumo gerado e salvo em cache.",
      });
    } catch {
      setFeedback({ kind: "error", text: "Erro de comunicação com a API." });
    } finally {
      setRunning(false);
    }
  };

  const handleAsk = async (questionText?: string) => {
    const q = (questionText ?? perguntaInput).trim();
    if (q.length < 3) return;
    setAsking(true);
    setFeedback(null);
    try {
      let res: Response;
      if (pendingPdf) {
        const fd = new FormData();
        fd.append("pergunta", q);
        fd.append("file", pendingPdf);
        res = await fetch(`/api/licitacoes/${licitacaoId}/perguntas`, {
          method: "POST",
          body: fd,
        });
      } else {
        res = await fetch(`/api/licitacoes/${licitacaoId}/perguntas`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pergunta: q }),
        });
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          kind: res.status === 503 ? "warn" : "error",
          text: data.error ?? "Não foi possível responder à pergunta.",
        });
        return;
      }

      setPerguntas((prev) => [...prev, data]);
      setPerguntaInput("");
      setPendingPdf(null);
    } catch {
      setFeedback({ kind: "error", text: "Erro de comunicação com a IA." });
    } finally {
      setAsking(false);
    }
  };

  const handleUploadForSummary = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPendingPdf(file);
    runAnalysis({ file });
  };

  const handleSendChecklist = async () => {
    if (!analise) return;
    setActionBusy("checklist");
    setFeedback(null);
    try {
      const res = await fetch(`/api/analises/${analise.id}/enviar-checklist`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setFeedback({
        kind: "ok",
        text: `${data.criados} exigência(s) enviada(s) ao Checklist (${data.vinculados} vinculada(s) ao Cofre).`,
      });
      onActionCompleted?.();
    } catch (err) {
      setFeedback({
        kind: "error",
        text:
          err instanceof Error
            ? err.message
            : "Erro ao enviar para o checklist.",
      });
    } finally {
      setActionBusy(null);
    }
  };

  const handleSendAgenda = async () => {
    if (!analise) return;
    setActionBusy("agenda");
    setFeedback(null);
    try {
      const res = await fetch(`/api/analises/${analise.id}/enviar-agenda`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setFeedback({
        kind: "ok",
        text: `${data.criados} prazo(s) adicionado(s) à Agenda.`,
      });
      onActionCompleted?.();
    } catch (err) {
      setFeedback({
        kind: "error",
        text:
          err instanceof Error ? err.message : "Erro ao enviar para a agenda.",
      });
    } finally {
      setActionBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Inteligência do Edital (IA)
            </h3>
            <p className="text-[11px] text-slate-500">
              Triagem em 15 segundos e perguntas livres sobre o documento.
            </p>
          </div>
        </div>

        <label className="cursor-pointer">
          <span className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-xs hover:bg-slate-50">
            <FileUp className="h-3.5 w-3.5" />
            {pendingPdf ? pendingPdf.name : "Enviar PDF (≤ 20 MB)"}
          </span>
          <input
            type="file"
            accept=".pdf,application/pdf"
            className="sr-only"
            onChange={handleUploadForSummary}
            disabled={running || asking}
          />
        </label>
      </div>

      {!aiConfigured && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <strong>GEMINI_API_KEY</strong> não configurada no <code>.env</code>.
          Configure a chave para gerar resumos e responder perguntas.
        </div>
      )}

      {feedback && (
        <div
          className={cn(
            "rounded-lg border px-3 py-2 text-xs",
            feedback.kind === "ok" &&
              "border-emerald-200 bg-emerald-50 text-emerald-800",
            feedback.kind === "warn" &&
              "border-amber-200 bg-amber-50 text-amber-800",
            feedback.kind === "error" &&
              "border-red-200 bg-red-50 text-red-700",
          )}
        >
          {feedback.text}
        </div>
      )}

      <Tabs defaultValue={defaultTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="resumo">
            <Sparkles className="mr-1.5 h-3.5 w-3.5" />
            Resumo do Edital
          </TabsTrigger>
          <TabsTrigger value="perguntas">
            <MessageSquare className="mr-1.5 h-3.5 w-3.5" />
            Pergunte ao Edital ({perguntas.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="resumo" className="space-y-4">
          <div className="flex justify-end">
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="h-8 text-xs"
              onClick={() => runAnalysis({ force: Boolean(analise) })}
              disabled={running}
            >
              {running ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : analise ? (
                <RefreshCw className="h-3.5 w-3.5" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {analise ? "Reanalisar" : "Gerar resumo com IA"}
            </Button>
          </div>

          {loading ? (
            <div className="py-6 text-center text-xs text-slate-400">
              Verificando análise em cache...
            </div>
          ) : !analise ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
              Nenhum resumo salvo ainda. Envie o PDF do edital ou clique em{" "}
              <strong>Gerar resumo com IA</strong>.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                      VEREDITO_STYLE[analise.veredito] ?? VEREDITO_STYLE.AVALIAR,
                    )}
                  >
                    {analise.veredito}
                  </span>
                  <Badge variant="outline">Score IA: {analise.scoreIA}/100</Badge>
                  <Badge variant="secondary">
                    Fonte: {analise.fonte}
                    {analise.arquivoNome ? ` (${analise.arquivoNome})` : ""}
                  </Badge>
                </div>

                <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-line">
                  {analise.resumoExecutivo}
                </p>

                {analise.justificativaScore && (
                  <p className="text-[11px] text-slate-500">
                    <strong>Justificativa:</strong> {analise.justificativaScore}
                  </p>
                )}

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={handleSendChecklist}
                    disabled={
                      actionBusy !== null ||
                      analise.exigenciasHabilitacao.length === 0
                    }
                  >
                    {actionBusy === "checklist" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ClipboardPlus className="h-3.5 w-3.5" />
                    )}
                    Enviar exigências para Checklist
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={handleSendAgenda}
                    disabled={
                      actionBusy !== null || analise.prazosCriticos.length === 0
                    }
                  >
                    {actionBusy === "agenda" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CalendarPlus className="h-3.5 w-3.5" />
                    )}
                    Enviar prazos para Agenda
                  </Button>
                </div>
              </div>

              {analise.armadilhasRiscos.length > 0 && (
                <div className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                    Alertas e Armadilhas ({analise.armadilhasRiscos.length})
                  </h4>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {analise.armadilhasRiscos.map((r, idx) => (
                      <div
                        key={`${r.titulo}-${idx}`}
                        className={cn(
                          "rounded-lg border p-3 text-xs",
                          RISCO_STYLE[r.nivel] ?? RISCO_STYLE.MEDIO,
                        )}
                      >
                        <div className="font-semibold">
                          [{r.nivel}] {r.titulo}
                        </div>
                        <p className="mt-1 opacity-90">{r.trechoOuMotivo}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {analise.exigenciasHabilitacao.length > 0 && (
                <div className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Exigências Críticas ({analise.exigenciasHabilitacao.length})
                  </h4>
                  <div className="space-y-1.5">
                    {analise.exigenciasHabilitacao.map((ex, idx) => (
                      <div
                        key={`${ex.item}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs"
                      >
                        <span className="text-slate-800">{ex.item}</span>
                        <Badge variant="secondary" className="text-[10px]">
                          {ex.categoria}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="perguntas" className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleAsk(q)}
                disabled={asking}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="max-h-80 space-y-2.5 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/50 p-3">
            {perguntas.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                Faça uma pergunta livre sobre o edital (ex.: percentual de
                atestado, prazo de entrega, garantia).
              </p>
            ) : (
              perguntas.map((p) => (
                <div key={p.id} className="space-y-1.5">
                  <div className="ml-auto max-w-[85%] rounded-lg bg-blue-600 px-3 py-2 text-xs text-white">
                    {p.pergunta}
                  </div>
                  <div className="mr-auto max-w-[90%] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 whitespace-pre-line">
                    {p.resposta}
                    <div className="mt-1 text-[10px] text-slate-400">
                      {formatDateTimePtBr(p.createdAt)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk();
            }}
            className="flex gap-2"
          >
            <Input
              value={perguntaInput}
              onChange={(e) => setPerguntaInput(e.target.value)}
              placeholder="Pergunte ao edital..."
              className="h-9 text-xs"
              disabled={asking}
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              className="h-9"
              disabled={asking || perguntaInput.trim().length < 3}
            >
              {asking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Enviar
            </Button>
          </form>
        </TabsContent>
      </Tabs>
    </div>
  );
}
