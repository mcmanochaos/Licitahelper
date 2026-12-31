"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Play,
  Plus,
  Trash2,
  Zap,
} from "lucide-react";
import type { AlertaRegra, CanalNotificacao, ExecucaoSync, PerfilEmpresa } from "@/db/schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UFS_BRASIL } from "@/lib/constants/pncp";
import { formatDateTimePtBr } from "@/lib/licitacoes/format";
import type { ChannelStatus } from "@/lib/notifications/types";
import type { SaudeSync } from "@/lib/pncp/health";
import { cn } from "@/lib/utils";
import { PerfilEmpresaTab } from "./perfil-empresa-tab";

interface AlertasViewProps {
  initialRegras: AlertaRegra[];
  initialLogs: ExecucaoSync[];
  initialChannels: ChannelStatus[];
  initialPerfil: PerfilEmpresa | null;
  initialSaude: SaudeSync;
}

const CANAL_OPTIONS: { id: CanalNotificacao; label: string }[] = [
  { id: "IN_APP", label: "In-App (Sininho)" },
  { id: "EMAIL", label: "E-mail (Resend)" },
  { id: "TELEGRAM", label: "Telegram" },
  { id: "WEBHOOK", label: "Webhook (WhatsApp/n8n)" },
];

export function AlertasView({
  initialRegras,
  initialLogs,
  initialChannels,
  initialPerfil,
  initialSaude,
}: AlertasViewProps) {
  const [regras, setRegras] = useState<AlertaRegra[]>(initialRegras);
  const [logs, setLogs] = useState<ExecucaoSync[]>(initialLogs);
  const [channels] = useState<ChannelStatus[]>(initialChannels);

  // Form nova regra
  const [nome, setNome] = useState("");
  const [palavrasInclusao, setPalavrasInclusao] = useState("");
  const [palavrasExclusao, setPalavrasExclusao] = useState("");
  const [ufsRaw, setUfsRaw] = useState("");
  const [scoreMinimo, setScoreMinimo] = useState("");
  const [canais, setCanais] = useState<CanalNotificacao[]>(["IN_APP"]);
  const [creating, setCreating] = useState(false);

  const [testingId, setTestingId] = useState<string | null>(null);
  const [runningMonitor, setRunningMonitor] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const reloadRegras = async () => {
    const res = await fetch("/api/alertas/regras");
    if (res.ok) {
      const data = await res.json();
      setRegras(data.items ?? []);
    }
  };

  const reloadLogs = async () => {
    const res = await fetch("/api/monitoramento");
    if (res.ok) {
      const data = await res.json();
      setLogs(data.logs ?? []);
    }
  };

  const notifyBell = () => {
    window.dispatchEvent(new Event("licitahelper:notifications-updated"));
  };

  const toggleCanal = (id: CanalNotificacao) => {
    setCanais((prev) => {
      if (prev.includes(id)) {
        const next = prev.filter((c) => c !== id);
        return next.length === 0 ? ["IN_APP"] : next;
      }
      return [...prev, id];
    });
  };

  const handleCreateRegra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;
    setCreating(true);
    setFeedback(null);
    try {
      const splitList = (raw: string) =>
        raw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

      const ufs = splitList(ufsRaw)
        .map((u) => u.toUpperCase())
        .filter((u) => (UFS_BRASIL as readonly string[]).includes(u));

      const res = await fetch("/api/alertas/regras", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: nome.trim(),
          palavrasInclusao: splitList(palavrasInclusao),
          palavrasExclusao: splitList(palavrasExclusao),
          ufs,
          scoreMinimo: scoreMinimo.trim() ? Number(scoreMinimo) : null,
          canais,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Erro ao criar regra");

      setNome("");
      setPalavrasInclusao("");
      setPalavrasExclusao("");
      setUfsRaw("");
      setScoreMinimo("");
      setCanais(["IN_APP"]);
      await reloadRegras();
      setFeedback("Regra criada com sucesso!");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Erro ao criar regra");
    } finally {
      setCreating(false);
    }
  };

  const handleToggleAtivo = async (regra: AlertaRegra) => {
    await fetch(`/api/alertas/regras/${regra.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ativo: !regra.ativo }),
    });
    await reloadRegras();
  };

  const handleDeleteRegra = async (id: string) => {
    await fetch(`/api/alertas/regras/${id}`, { method: "DELETE" });
    await reloadRegras();
  };

  const handleTestar = async (id: string) => {
    setTestingId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/alertas/regras/${id}/testar`, {
        method: "POST",
      });
      if (res.ok) {
        setFeedback("Disparo de teste enviado! Confira o Sininho no topo.");
        notifyBell();
      }
    } finally {
      setTestingId(null);
    }
  };

  const handleRunMonitor = async () => {
    setRunningMonitor(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/monitoramento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const exec = await res.json();
      if (!res.ok) throw new Error(exec.error ?? "Erro ao executar verificação");

      await reloadLogs();
      await reloadRegras();
      notifyBell();
      setFeedback(
        `Verificação concluída (${exec.status}): ${exec.novasLicitacoes} novas, ${exec.licitacoesAtualizadas} atualizadas, ${exec.alertasGerados} alerta(s) gerado(s).`,
      );
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "Falha ao executar verificação.",
      );
    } finally {
      setRunningMonitor(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1300px] space-y-5 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Alertas, Monitoramento e Perfil
          </h1>
          <p className="text-xs text-slate-500">
            Configure regras automáticas, canais de notificação, acompanhe logs
            de sincronização e calibre o Score Go/No-Go.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={handleRunMonitor}
          disabled={runningMonitor}
        >
          {runningMonitor ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          Executar verificação agora
        </Button>
      </div>

      {feedback && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs text-blue-800">
          {feedback}
        </div>
      )}

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-2">
          Saúde da varredura PNCP
        </h2>
        {initialSaude.ultimaVarredura ? (
          <div className="space-y-2 text-xs text-slate-600">
            <p>
              Última varredura:{" "}
              <strong>
                {formatDateTimePtBr(initialSaude.ultimaVarredura.iniciadoAt)}
              </strong>{" "}
              · janela {initialSaude.ultimaVarredura.janelaInicio ?? "—"} a{" "}
              {initialSaude.ultimaVarredura.janelaFim ?? "—"} ·{" "}
              {initialSaude.ultimaVarredura.paginasLidas} página(s) ·{" "}
              {initialSaude.ultimaVarredura.totalRecebido}/
              {initialSaude.ultimaVarredura.totalEsperado} registros ·{" "}
              {initialSaude.ultimaVarredura.novasLicitacoes} nova(s) ·{" "}
              cobertura{" "}
              <strong>
                {initialSaude.ultimaVarredura.coberturaCompleta
                  ? "COMPLETA"
                  : "PARCIAL"}
              </strong>
            </p>
            {initialSaude.ultimaVarredura.erroDetalhe && (
              <p className="text-amber-700">
                {initialSaude.ultimaVarredura.erroDetalhe}
              </p>
            )}
            <p>
              Base local: {initialSaude.totalLicitacoesPncp} licitação(ões)
              reais do PNCP
              {initialSaude.totalExemplosSeed > 0
                ? ` · ${initialSaude.totalExemplosSeed} de exemplo (seed) — rode npm run db:limpar-exemplos -- --confirmar`
                : ""}
              .
            </p>
            <div className="flex flex-wrap gap-1.5">
              {initialSaude.checkpoints.map((c) => (
                <Badge key={c.codigoModalidade} variant="outline" className="text-[10px]">
                  {c.modalidade}: até {c.publicacaoAte ?? "nunca"}
                </Badge>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-600">
            Nenhuma varredura ainda. Rode <code>npm run sync:pncp</code> no
            terminal para popular a base com dados reais do PNCP.
          </p>
        )}
      </Card>

      <Tabs defaultValue="regras">
        <TabsList>
          <TabsTrigger value="regras">
            Regras de Alerta ({regras.length})
          </TabsTrigger>
          <TabsTrigger value="monitoramento">
            Monitoramento & Logs ({logs.length})
          </TabsTrigger>
          <TabsTrigger value="perfil">Perfil da Empresa</TabsTrigger>
        </TabsList>

        <TabsContent value="regras" className="space-y-4">
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">
              Nova regra de alerta
            </h2>
            <form onSubmit={handleCreateRegra} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1">
                  <Label htmlFor="regra-nome">Nome da regra *</Label>
                  <Input
                    id="regra-nome"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Ex.: Notebooks SP"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="regra-inc">
                    Palavras de inclusão (vírgula)
                  </Label>
                  <Input
                    id="regra-inc"
                    value={palavrasInclusao}
                    onChange={(e) => setPalavrasInclusao(e.target.value)}
                    placeholder="notebook, monitor"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="regra-exc">Exclusão (vírgula)</Label>
                  <Input
                    id="regra-exc"
                    value={palavrasExclusao}
                    onChange={(e) => setPalavrasExclusao(e.target.value)}
                    placeholder="locação"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="regra-ufs">UFs</Label>
                    <Input
                      id="regra-ufs"
                      value={ufsRaw}
                      onChange={(e) => setUfsRaw(e.target.value)}
                      placeholder="SP, MG"
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="regra-score">Score mín.</Label>
                    <Input
                      id="regra-score"
                      type="number"
                      min="0"
                      max="100"
                      value={scoreMinimo}
                      onChange={(e) => setScoreMinimo(e.target.value)}
                      placeholder="60"
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="text-xs font-medium text-slate-500">
                    Canais:
                  </span>
                  {CANAL_OPTIONS.map((c) => (
                    <label
                      key={c.id}
                      className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer"
                    >
                      <Checkbox
                        checked={canais.includes(c.id)}
                        onCheckedChange={() => toggleCanal(c.id)}
                      />
                      {c.label}
                    </label>
                  ))}
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={creating || !nome.trim()}
                >
                  {creating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  Criar regra
                </Button>
              </div>
            </form>
          </Card>

          <Card className="overflow-hidden">
            {regras.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Nenhuma regra de alerta criada ainda.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Regra</TableHead>
                    <TableHead>Critérios</TableHead>
                    <TableHead>Canais</TableHead>
                    <TableHead>Último disparo</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {regras.map((regra) => (
                    <TableRow key={regra.id}>
                      <TableCell className="font-medium text-slate-900">
                        {regra.nome}
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        <div>
                          {regra.palavrasInclusao.length > 0
                            ? `Inclui: ${regra.palavrasInclusao.join(", ")}`
                            : "Qualquer objeto"}
                        </div>
                        <div className="text-slate-400">
                          {regra.ufs.length > 0 ? `UFs: ${regra.ufs.join(", ")} · ` : ""}
                          {regra.scoreMinimo !== null
                            ? `Score ≥ ${regra.scoreMinimo}%`
                            : "Sem score mín."}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {regra.canais.map((c) => (
                            <Badge key={c} variant="outline" className="text-[10px]">
                              {c}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                        {regra.ultimoDisparoAt
                          ? formatDateTimePtBr(regra.ultimoDisparoAt)
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => handleToggleAtivo(regra)}
                          className={cn(
                            "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer",
                            regra.ativo
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-slate-200 bg-slate-100 text-slate-500",
                          )}
                        >
                          {regra.ativo ? "Ativa" : "Pausada"}
                        </button>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            disabled={testingId === regra.id}
                            onClick={() => handleTestar(regra.id)}
                          >
                            {testingId === regra.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Zap className="h-3 w-3" />
                            )}
                            Testar disparo
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleDeleteRegra(regra.id)}
                            className="text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="monitoramento" className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {channels.map((ch) => (
              <Card key={ch.id} className="p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    {ch.label}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                      ch.configured
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-amber-200 bg-amber-50 text-amber-700",
                    )}
                  >
                    {ch.configured ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" /> Configurado
                      </>
                    ) : (
                      "Falta env"
                    )}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">{ch.hint}</p>
              </Card>
            ))}
          </div>

          <Card className="overflow-hidden">
            {logs.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Nenhuma execução registrada ainda. Clique em{" "}
                <strong>Executar verificação agora</strong>.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Início</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Novas</TableHead>
                    <TableHead className="text-right">Atualizadas</TableHead>
                    <TableHead className="text-right">Alertas</TableHead>
                    <TableHead>Observação / Erro</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-xs whitespace-nowrap">
                        {formatDateTimePtBr(log.iniciadoAt)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px]">
                          {log.tipo}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                            log.status === "OK" &&
                              "border-emerald-200 bg-emerald-50 text-emerald-700",
                            log.status === "PARCIAL" &&
                              "border-amber-200 bg-amber-50 text-amber-800",
                            log.status === "ERRO" &&
                              "border-red-200 bg-red-50 text-red-700",
                          )}
                        >
                          {log.status}
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">
                        {log.novasLicitacoes}
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">
                        {log.licitacoesAtualizadas}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold tabular-nums">
                        {log.alertasGerados}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500 max-w-xs truncate">
                        {log.erroDetalhe ?? "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="perfil">
          <PerfilEmpresaTab initialPerfil={initialPerfil} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
