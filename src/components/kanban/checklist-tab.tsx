"use client";

import React, { useState } from "react";
import { FileCheck2, Loader2, Plus, Trash2 } from "lucide-react";
import type { OportunidadeDocumentoStatus } from "@/db/schema";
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
import { CHECKLIST_STATUS_META } from "@/lib/constants/gestao";
import type { DocumentoComStatus } from "@/lib/documentos/queries";
import type { ChecklistItemComDocumento } from "@/lib/oportunidades/queries";
import { cn } from "@/lib/utils";

interface ChecklistTabProps {
  oportunidadeId: string;
  items: ChecklistItemComDocumento[];
  cofreDocumentos: DocumentoComStatus[];
  onChanged: () => void;
}

export function ChecklistTab({
  oportunidadeId,
  items,
  cofreDocumentos,
  onChanged,
}: ChecklistTabProps) {
  const [nomeExigido, setNomeExigido] = useState("");
  const [obrigatorio, setObrigatorio] = useState(true);
  const [selectedDocId, setSelectedDocId] = useState<string>("none");
  const [adding, setAdding] = useState(false);

  const prontos = items.filter(
    (i) => i.status === "ANEXADO" || i.status === "NAO_APLICAVEL",
  ).length;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomeExigido.trim()) return;
    setAdding(true);
    try {
      const documentoId = selectedDocId === "none" ? null : selectedDocId;
      await fetch(`/api/oportunidades/${oportunidadeId}/documentos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nomeExigido: nomeExigido.trim(),
          obrigatorio,
          documentoId,
          status: documentoId ? "ANEXADO" : "PENDENTE",
        }),
      });
      setNomeExigido("");
      setSelectedDocId("none");
      setObrigatorio(true);
      onChanged();
    } finally {
      setAdding(false);
    }
  };

  const handleLinkDocumento = async (itemId: string, value: string) => {
    const documentoId = value === "none" ? null : value;
    await fetch(`/api/oportunidades/${oportunidadeId}/documentos/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        documentoId,
        status: documentoId ? "ANEXADO" : "PENDENTE",
      }),
    });
    onChanged();
  };

  const handleChangeStatus = async (
    itemId: string,
    status: OportunidadeDocumentoStatus,
  ) => {
    await fetch(`/api/oportunidades/${oportunidadeId}/documentos/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    onChanged();
  };

  const handleDelete = async (itemId: string) => {
    await fetch(`/api/oportunidades/${oportunidadeId}/documentos/${itemId}`, {
      method: "DELETE",
    });
    onChanged();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
          <FileCheck2 className="h-4 w-4 text-blue-600" />
          Progresso do checklist
        </span>
        <span className="text-xs font-semibold text-slate-900">
          {prontos}/{items.length} prontos
        </span>
      </div>

      <form
        onSubmit={handleAdd}
        className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3"
      >
        <Input
          value={nomeExigido}
          onChange={(e) => setNomeExigido(e.target.value)}
          placeholder="Ex.: CND Federal RFB/PGFN"
          className="h-8 bg-white text-xs"
        />

        <div className="flex flex-wrap items-center gap-2">
          <Select value={selectedDocId} onValueChange={setSelectedDocId}>
            <SelectTrigger className="h-8 flex-1 min-w-[200px] bg-white text-xs">
              <SelectValue placeholder="Vincular certidão do Cofre (opcional)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Sem vínculo ainda</SelectItem>
              {cofreDocumentos.map((doc) => (
                <SelectItem key={doc.id} value={doc.id}>
                  {doc.nome} ({doc.statusLabel})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
            <Checkbox
              checked={obrigatorio}
              onCheckedChange={(v) => setObrigatorio(Boolean(v))}
            />
            Obrigatório
          </label>

          <Button
            type="submit"
            variant="primary"
            size="sm"
            className="h-8 text-xs"
            disabled={adding || !nomeExigido.trim()}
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

      {items.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-400">
          Nenhum documento exigido cadastrado neste checklist.
        </p>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const stMeta = CHECKLIST_STATUS_META[item.status];
            return (
              <div
                key={item.id}
                className="rounded-lg border border-slate-200 bg-white p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      {item.nomeExigido}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {item.obrigatorio && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          Obrigatório
                        </span>
                      )}
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                          stMeta.badgeClass,
                        )}
                      >
                        {stMeta.label}
                      </span>
                      {item.documento && (
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                            item.documento.badgeClass,
                          )}
                          title={item.documento.detalheValidade}
                        >
                          Certidão: {item.documento.labelValidade} (
                          {item.documento.detalheValidade})
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                    aria-label="Remover requisito"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_140px]">
                  <Select
                    value={item.documentoId ?? "none"}
                    onValueChange={(v) => handleLinkDocumento(item.id, v)}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Vincular certidão do Cofre" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Não vinculado</SelectItem>
                      {cofreDocumentos.map((doc) => (
                        <SelectItem key={doc.id} value={doc.id}>
                          {doc.nome} ({doc.statusLabel})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={item.status}
                    onValueChange={(v) =>
                      handleChangeStatus(item.id, v as OportunidadeDocumentoStatus)
                    }
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PENDENTE">Pendente</SelectItem>
                      <SelectItem value="ANEXADO">Anexado</SelectItem>
                      <SelectItem value="NAO_APLICAVEL">Não aplicável</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
