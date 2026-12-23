"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCheck,
  ExternalLink,
  Info,
  Loader2,
  MessageSquareWarning,
  Plus,
  Trash2,
} from "lucide-react";
import type { ChatMensagem, ChatPortal } from "@/db/schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ChatMonitoramentoView } from "@/lib/chat/queries";
import { formatDateTimePtBr } from "@/lib/licitacoes/format";
import { cn } from "@/lib/utils";

interface OportunidadeOption {
  id: string;
  orgao: string;
  uf: string;
}

interface ChatCentralProps {
  initialMonitoramentos: ChatMonitoramentoView[];
  oportunidadesOptions: OportunidadeOption[];
  pcpConfigured: boolean;
  initialMonId?: string | null;
}

const PORTAL_OPTIONS: { value: ChatPortal; label: string }[] = [
  { value: "COMPRAS_GOV", label: "Compras.gov.br" },
  { value: "PORTAL_CP", label: "Portal de Compras Públicas" },
  { value: "BLL", label: "BLL Compras" },
  { value: "LICITACOES_E", label: "Licitações-e (BB)" },
  { value: "LICITAR_DIGITAL", label: "Licitar Digital" },
  { value: "BBMNET", label: "BBMNET" },
  { value: "OUTRO", label: "Outro" },
];

export function ChatCentral({
  initialMonitoramentos,
  oportunidadesOptions,
  pcpConfigured,
  initialMonId = null,
}: ChatCentralProps) {
  const router = useRouter();
  const [monitoramentos, setMonitoramentos] = useState(initialMonitoramentos);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialMonId ?? initialMonitoramentos[0]?.id ?? null,
  );
  const [mensagens, setMensagens] = useState<ChatMensagem[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [opId, setOpId] = useState(oportunidadesOptions[0]?.id ?? "");
  const [portal, setPortal] = useState<ChatPortal>("COMPRAS_GOV");
  const [urlSala, setUrlSala] = useState("");
  const [identificador, setIdentificador] = useState("");
  const [saving, setSaving] = useState(false);

  const reloadMonitoramentos = useCallback(async () => {
    const res = await fetch("/api/chat/monitoramentos");
    if (res.ok) {
      const data = await res.json();
      setMonitoramentos(data.items ?? []);
    }
    router.refresh();
  }, [router]);

  const loadMensagens = useCallback(async (monId: string) => {
    setLoadingMsgs(true);
    try {
      const res = await fetch(`/api/chat/monitoramentos/${monId}/mensagens`);
      if (res.ok) {
        const data = await res.json();
        setMensagens(data.items ?? []);
      }
    } finally {
      setLoadingMsgs(false);
    }
  }, []);

  useEffect(() => {
    if (selectedId) {
      loadMensagens(selectedId);
    } else {
      setMensagens([]);
    }
  }, [selectedId, loadMensagens]);

  const selectedMon =
    monitoramentos.find((m) => m.id === selectedId) ?? null;

  const handleCreateMon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opId || !urlSala.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/chat/monitoramentos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oportunidadeId: opId,
          portal,
          urlSala: urlSala.trim(),
          identificadorExterno: identificador.trim() || null,
        }),
      });
      if (res.ok) {
        const created = await res.json();
        setDialogOpen(false);
        setUrlSala("");
        setIdentificador("");
        await reloadMonitoramentos();
        setSelectedId(created.id);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleMarkMsgRead = async (msgId: string) => {
    const res = await fetch(`/api/chat/mensagens/${msgId}`, {
      method: "PATCH",
    });
    if (res.ok) {
      setMensagens((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, lida: true } : m)),
      );
      await reloadMonitoramentos();
    }
  };

  const handleMarkAllRead = async () => {
    if (!selectedId) return;
    await fetch(`/api/chat/monitoramentos/${selectedId}/mensagens`, {
      method: "POST",
    });
    setMensagens((prev) => prev.map((m) => ({ ...m, lida: true })));
    await reloadMonitoramentos();
  };

  const handleDeleteMon = async (id: string) => {
    if (!window.confirm("Remover monitoramento deste chat?")) return;
    await fetch(`/api/chat/monitoramentos/${id}`, { method: "DELETE" });
    await reloadMonitoramentos();
    setSelectedId(null);
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <MessageSquareWarning className="h-5 w-5 text-red-600" />
            Monitoramento de Chat do Pregoeiro
          </h1>
          <p className="text-xs text-slate-500">
            Mensagens urgentes (convocação, proposta, habilitação, prazo,
            recurso, suspensão...) recebem destaque vermelho e disparo imediato.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => setDialogOpen(true)}
          disabled={oportunidadesOptions.length === 0}
        >
          <Plus className="h-4 w-4" />
          Adicionar monitoramento
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
        {/* Lista lateral */}
        <Card className="p-3 space-y-2 h-fit">
          <div className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Salas monitoradas ({monitoramentos.length})
          </div>
          {monitoramentos.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              Nenhuma sala monitorada ainda. Clique em{" "}
              <strong>Adicionar monitoramento</strong>.
            </div>
          ) : (
            <div className="space-y-1.5">
              {monitoramentos.map((mon) => (
                <button
                  key={mon.id}
                  type="button"
                  onClick={() => setSelectedId(mon.id)}
                  className={cn(
                    "w-full rounded-lg border p-3 text-left transition-colors cursor-pointer",
                    selectedId === mon.id
                      ? "border-blue-400 bg-blue-50/70"
                      : "border-slate-200 bg-white hover:bg-slate-50",
                    mon.criticasNaoLidas > 0 && "border-l-4 border-l-red-600",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 line-clamp-1">
                      {mon.orgao}
                    </span>
                    {mon.naoLidas > 0 && (
                      <span
                        className={cn(
                          "inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[10px] font-bold text-white",
                          mon.criticasNaoLidas > 0
                            ? "bg-red-600"
                            : "bg-blue-600",
                        )}
                      >
                        {mon.naoLidas}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <Badge variant="outline" className="text-[10px]">
                      {mon.portal}
                    </Badge>
                    <span>{mon.uf}</span>
                    {mon.criticasNaoLidas > 0 && (
                      <span className="font-semibold text-red-600">
                        {mon.criticasNaoLidas} crítica(s)
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>

        {/* Timeline */}
        <div className="space-y-4">
          <Card className="p-5 min-h-[340px]">
            {!selectedMon ? (
              <div className="py-16 text-center text-sm text-slate-400">
                Selecione uma sala monitorada à esquerda para ver as mensagens.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      {selectedMon.orgao}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {selectedMon.portal} · {selectedMon.uf}
                      {selectedMon.identificadorExterno
                        ? ` · ID: ${selectedMon.identificadorExterno}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button asChild variant="primary" size="sm" className="h-8 text-xs">
                      <a
                        href={selectedMon.urlSala}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Abrir sala oficial
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                    {selectedMon.naoLidas > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={handleMarkAllRead}
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Marcar todas lidas
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-red-600 hover:bg-red-50"
                      onClick={() => handleDeleteMon(selectedMon.id)}
                      title="Remover monitoramento"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {loadingMsgs ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                  </div>
                ) : mensagens.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-xs text-slate-500">
                    Nenhuma mensagem capturada ainda para esta sala. Envie
                    mensagens via extensão Chrome ou webhook em{" "}
                    <code>POST /api/chat/ingest</code>.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {mensagens.map((msg) => (
                      <div
                        key={msg.id}
                        className={cn(
                          "rounded-lg border p-3.5 space-y-1.5",
                          msg.critica
                            ? "border-red-300 bg-red-50/80"
                            : "border-slate-200 bg-white",
                          msg.lida && !msg.critica && "opacity-75",
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <Badge
                              variant={
                                msg.critica
                                  ? "destructive"
                                  : msg.remetente === "PREGOEIRO"
                                    ? "info"
                                    : "secondary"
                              }
                              className="text-[10px]"
                            >
                              {msg.critica && (
                                <AlertTriangle className="h-3 w-3 mr-0.5" />
                              )}
                              {msg.critica ? "CRÍTICA · " : ""}
                              {msg.remetente}
                            </Badge>
                            {msg.autorNome && (
                              <span className="font-semibold text-slate-800">
                                {msg.autorNome}
                              </span>
                            )}
                            <span className="text-[11px] text-slate-500">
                              {formatDateTimePtBr(msg.enviadaEm)}
                            </span>
                          </div>

                          {!msg.lida && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 text-[11px]"
                              onClick={() => handleMarkMsgRead(msg.id)}
                            >
                              <Check className="h-3 w-3" />
                              Marcar como lida
                            </Button>
                          )}
                        </div>
                        <p className="text-sm text-slate-900 leading-relaxed">
                          {msg.conteudo}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Card de ajuda rápida para conectar extensão Chrome / Webhook */}
          <Card className="border-blue-200 bg-blue-50/40 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-blue-900">
                <Info className="h-4 w-4" />
                Como conectar extensão do Chrome ou webhook de captura
              </h3>
              <Badge
                variant={pcpConfigured ? "success" : "secondary"}
                className="text-[10px]"
              >
                Portal CP API: {pcpConfigured ? "Ativa" : "Aguardando PCP_API_KEY"}
              </Badge>
            </div>
            <p className="text-xs text-slate-700">
              Envie requisições <code>POST /api/chat/ingest</code> (CORS liberado
              para <code>chrome-extension://</code>) com header{" "}
              <code>Authorization: Bearer &lt;CHAT_INGEST_TOKEN&gt;</code>:
            </p>
            <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3 text-[11px] text-slate-100">
{`{
  "identificadorExterno": "PREGAO-015-2026",
  "urlSala": "https://compras.gov.br/...",
  "mensagens": [
    {
      "remetente": "PREGOEIRO",
      "autorNome": "Pregoeiro João",
      "conteudo": "Convocação para envio da proposta ajustada em até 2 horas.",
      "enviadaEm": "2026-12-23T14:30:00Z"
    }
  ]
}`}
            </pre>
          </Card>
        </div>
      </div>

      {/* Modal Adicionar Monitoramento */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar monitoramento de chat</DialogTitle>
            <DialogDescription>
              Vincule uma oportunidade do Kanban para receber alertas críticos
              do pregoeiro.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateMon} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="mon-op">Oportunidade (Kanban) *</Label>
              <select
                id="mon-op"
                value={opId}
                onChange={(e) => setOpId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
              >
                {oportunidadesOptions.map((op) => (
                  <option key={op.id} value={op.id}>
                    {op.orgao} ({op.uf})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="mon-portal">Portal *</Label>
              <select
                id="mon-portal"
                value={portal}
                onChange={(e) => setPortal(e.target.value as ChatPortal)}
                className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
              >
                {PORTAL_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="mon-url">URL da sala oficial *</Label>
              <Input
                id="mon-url"
                value={urlSala}
                onChange={(e) => setUrlSala(e.target.value)}
                placeholder="https://cnetmobile.estaleiro.serpro.gov.br/..."
                required
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="mon-ext">
                Identificador externo (opcional — usado pela extensão)
              </Label>
              <Input
                id="mon-ext"
                value={identificador}
                onChange={(e) => setIdentificador(e.target.value)}
                placeholder="Ex.: PREGAO-015-2026"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Ativar monitoramento
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
