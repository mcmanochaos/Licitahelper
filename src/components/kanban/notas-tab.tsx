"use client";

import React, { useState } from "react";
import { Loader2, Send, Trash2 } from "lucide-react";
import type { OportunidadeNota } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTimePtBr } from "@/lib/licitacoes/format";

interface NotasTabProps {
  oportunidadeId: string;
  notas: OportunidadeNota[];
  onChanged: () => void;
}

export function NotasTab({ oportunidadeId, notas, onChanged }: NotasTabProps) {
  const [autor, setAutor] = useState("Equipe");
  const [conteudo, setConteudo] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!conteudo.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/oportunidades/${oportunidadeId}/notas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          autor: autor.trim() || "Equipe",
          conteudo: conteudo.trim(),
        }),
      });
      if (!res.ok) throw new Error("Erro ao salvar nota");
      setConteudo("");
      onChanged();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (notaId: string) => {
    await fetch(`/api/oportunidades/${oportunidadeId}/notas/${notaId}`, {
      method: "DELETE",
    });
    onChanged();
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
        <Input
          value={autor}
          onChange={(e) => setAutor(e.target.value)}
          placeholder="Seu nome"
          className="h-8 text-xs bg-white"
        />
        <Textarea
          value={conteudo}
          onChange={(e) => setConteudo(e.target.value)}
          placeholder="Adicione observações técnicas, contato do pregoeiro, estratégia de lance..."
          className="bg-white text-xs"
        />
        <div className="flex justify-end">
          <Button type="submit" variant="primary" size="sm" disabled={submitting || !conteudo.trim()}>
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Adicionar nota
          </Button>
        </div>
      </form>

      {notas.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-400">
          Nenhuma nota registrada ainda.
        </p>
      ) : (
        <div className="space-y-2.5">
          {notas.map((nota) => (
            <div
              key={nota.id}
              className="rounded-lg border border-slate-200 bg-white p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-800">{nota.autor}</span>
                <div className="flex items-center gap-2 text-slate-400">
                  <span>{formatDateTimePtBr(nota.createdAt)}</span>
                  <button
                    type="button"
                    onClick={() => handleDelete(nota.id)}
                    className="hover:text-red-600 cursor-pointer"
                    aria-label="Remover nota"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-line">
                {nota.conteudo}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
