"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Loader2, MessageSquareWarning, Save, Star, Trash2 } from "lucide-react";
import type {
  OportunidadePrioridade,
  OportunidadeStatus,
} from "@/db/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  OPORTUNIDADE_PRIORIDADE_META,
  OPORTUNIDADE_STATUS_META,
} from "@/lib/constants/gestao";
import type { DocumentoComStatus } from "@/lib/documentos/queries";
import { formatCurrencyBRL } from "@/lib/licitacoes/format";
import type { OportunidadeDetalhe } from "@/lib/oportunidades/queries";
import { cn } from "@/lib/utils";
import { ChecklistTab } from "./checklist-tab";
import { NotasTab } from "./notas-tab";
import { PrazosTab } from "./prazos-tab";
import { AnaliseEditalPanel } from "@/components/ai/analise-edital-panel";

interface OportunidadeDrawerProps {
  oportunidadeId: string | null;
  cofreDocumentos: DocumentoComStatus[];
  onClose: () => void;
  onUpdated: () => void;
}

export function OportunidadeDrawer({
  oportunidadeId,
  cofreDocumentos,
  onClose,
  onUpdated,
}: OportunidadeDrawerProps) {
  const [detalhe, setDetalhe] = useState<OportunidadeDetalhe | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [status, setStatus] = useState<OportunidadeStatus>("TRIAGEM");
  const [prioridade, setPrioridade] = useState<OportunidadePrioridade>("MEDIA");
  const [favorito, setFavorito] = useState(false);
  const [responsavel, setResponsavel] = useState("");
  const [valorProposta, setValorProposta] = useState("");
  const [motivoPerda, setMotivoPerda] = useState("");

  const fetchDetalhe = useCallback(async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/oportunidades/${id}`);
      if (!res.ok) throw new Error("Falha ao carregar oportunidade");
      const data = (await res.json()) as OportunidadeDetalhe;
      setDetalhe(data);
      setStatus(data.status);
      setPrioridade(data.prioridade);
      setFavorito(data.favorito);
      setResponsavel(data.responsavel ?? "");
      setValorProposta(data.valorProposta ?? "");
      setMotivoPerda(data.motivoPerda ?? "");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (oportunidadeId) {
      fetchDetalhe(oportunidadeId);
    } else {
      setDetalhe(null);
    }
  }, [oportunidadeId, fetchDetalhe]);

  const handleSaveResumo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oportunidadeId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/oportunidades/${oportunidadeId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          prioridade,
          favorito,
          responsavel: responsavel.trim() || null,
          valorProposta: valorProposta.trim() || null,
          motivoPerda: motivoPerda.trim() || null,
        }),
      });
      if (!res.ok) throw new Error("Erro ao salvar");
      await fetchDetalhe(oportunidadeId);
      onUpdated();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!oportunidadeId) return;
    if (!window.confirm("Remover esta oportunidade do Kanban?")) return;
    await fetch(`/api/oportunidades/${oportunidadeId}`, { method: "DELETE" });
    onUpdated();
    onClose();
  };

  const handleSubChange = async () => {
    if (!oportunidadeId) return;
    await fetchDetalhe(oportunidadeId);
    onUpdated();
  };

  return (
    <Sheet open={Boolean(oportunidadeId)} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="overflow-y-auto p-0">
        <SheetHeader>
          <SheetTitle className="line-clamp-2 pr-4">
            {detalhe ? detalhe.licitacao.razaoSocialOrgao : "Carregando..."}
          </SheetTitle>
          <SheetDescription>
            {detalhe
              ? `${detalhe.licitacao.modalidade} · ${detalhe.licitacao.uf} · ${detalhe.licitacao.numeroControlePNCP}`
              : "Gestão completa da oportunidade"}
          </SheetDescription>
        </SheetHeader>

        {loading && !detalhe ? (
          <div className="flex flex-1 items-center justify-center py-20 text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : detalhe ? (
          <div className="flex-1 p-5">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <Button asChild variant="outline" size="sm" className="h-7 text-xs">
                <Link href={`/licitacoes/${detalhe.licitacao.id}`}>
                  Ver licitação completa
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="h-7 text-xs">
                <Link href="/chat">
                  <MessageSquareWarning className="h-3.5 w-3.5 text-red-600" />
                  Monitorar Chat
                </Link>
              </Button>
              {detalhe.licitacao.urlEdital && (
                <Button asChild variant="ghost" size="sm" className="h-7 text-xs text-blue-600">
                  <a
                    href={detalhe.licitacao.urlEdital}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Edital oficial
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={cn(
                  "h-7 text-xs ml-auto",
                  favorito && "border-amber-300 bg-amber-50 text-amber-700",
                )}
                onClick={() => setFavorito((prev) => !prev)}
              >
                <Star className={cn("h-3.5 w-3.5", favorito && "fill-amber-400")} />
                {favorito ? "Favorito" : "Favoritar"}
              </Button>
            </div>

            <Tabs defaultValue="resumo">
              <TabsList className="w-full grid grid-cols-5">
                <TabsTrigger value="resumo">Resumo</TabsTrigger>
                <TabsTrigger value="ia">Análise IA</TabsTrigger>
                <TabsTrigger value="notas">
                  Notas ({detalhe.notas.length})
                </TabsTrigger>
                <TabsTrigger value="checklist">
                  Docs ({detalhe.contadores.checklistProntos}/
                  {detalhe.contadores.checklistTotal})
                </TabsTrigger>
                <TabsTrigger value="prazos">
                  Prazos ({detalhe.eventos.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="resumo">
                <form onSubmit={handleSaveResumo} className="space-y-4">
                  <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Objeto
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">
                      {detalhe.licitacao.objeto}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      Valor estimado:{" "}
                      <strong className="text-slate-900">
                        {formatCurrencyBRL(detalhe.licitacao.valorEstimado)}
                      </strong>
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Coluna / Status</Label>
                      <Select
                        value={status}
                        onValueChange={(v) => setStatus(v as OportunidadeStatus)}
                      >
                        <SelectTrigger className="h-9 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(OPORTUNIDADE_STATUS_META).map(
                            ([key, meta]) => (
                              <SelectItem key={key} value={key}>
                                {meta.label}
                              </SelectItem>
                            ),
                          )}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Prioridade</Label>
                      <Select
                        value={prioridade}
                        onValueChange={(v) =>
                          setPrioridade(v as OportunidadePrioridade)
                        }
                      >
                        <SelectTrigger className="h-9 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(OPORTUNIDADE_PRIORIDADE_META).map(
                            ([key, meta]) => (
                              <SelectItem key={key} value={key}>
                                {meta.label}
                              </SelectItem>
                            ),
                          )}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="op-responsavel">Responsável</Label>
                      <Input
                        id="op-responsavel"
                        value={responsavel}
                        onChange={(e) => setResponsavel(e.target.value)}
                        placeholder="Quem toca esta oportunidade"
                        className="h-9 text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="op-valor-proposta">
                        Valor da proposta (R$)
                      </Label>
                      <Input
                        id="op-valor-proposta"
                        value={valorProposta}
                        onChange={(e) => setValorProposta(e.target.value)}
                        placeholder="Ex.: 125000.00"
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>

                  {(status === "PERDIDA" || status === "DESCARTADA" || motivoPerda) && (
                    <div className="space-y-1.5">
                      <Label htmlFor="op-motivo">
                        Motivo da perda / descarte
                      </Label>
                      <Textarea
                        id="op-motivo"
                        value={motivoPerda}
                        onChange={(e) => setMotivoPerda(e.target.value)}
                        placeholder="Opcional"
                        className="text-xs"
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleDelete}
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                      Remover
                    </Button>

                    <Button type="submit" variant="primary" size="sm" disabled={saving}>
                      {saving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                      Salvar alterações
                    </Button>
                  </div>
                </form>
              </TabsContent>

              <TabsContent value="ia">
                <AnaliseEditalPanel
                  licitacaoId={detalhe.licitacao.id}
                  onActionCompleted={handleSubChange}
                />
              </TabsContent>

              <TabsContent value="notas">
                <NotasTab
                  oportunidadeId={detalhe.id}
                  notas={detalhe.notas}
                  onChanged={handleSubChange}
                />
              </TabsContent>

              <TabsContent value="checklist">
                <ChecklistTab
                  oportunidadeId={detalhe.id}
                  items={detalhe.checklist}
                  cofreDocumentos={cofreDocumentos}
                  onChanged={handleSubChange}
                />
              </TabsContent>

              <TabsContent value="prazos">
                <PrazosTab
                  oportunidadeId={detalhe.id}
                  dataAberturaProposta={detalhe.licitacao.dataAberturaProposta}
                  eventos={detalhe.eventos}
                  onChanged={handleSubChange}
                />
              </TabsContent>
            </Tabs>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
