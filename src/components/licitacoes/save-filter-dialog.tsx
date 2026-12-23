"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import {
  extractInlineTerms,
  type LicitacaoSearchFilters,
} from "@/lib/licitacoes/search-params";

interface SaveFilterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filters: LicitacaoSearchFilters;
}

export function SaveFilterDialog({
  open,
  onOpenChange,
  filters,
}: SaveFilterDialogProps) {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nome.trim().length < 2) {
      setError("Informe um nome para o filtro.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const { includeTerms, excludeTerms } = extractInlineTerms(
        filters.q,
        filters.exclude,
      );

      const res = await fetch("/api/filtros-salvos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: nome.trim(),
          palavrasInclusao: includeTerms,
          palavrasExclusao: excludeTerms,
          ufs: filters.ufs,
          modalidades: filters.modalidades,
          valorMin: filters.valorMin ?? null,
          valorMax: filters.valorMax ?? null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Erro ao salvar filtro.");
      }

      setNome("");
      onOpenChange(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar filtro.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Salvar filtro de busca</DialogTitle>
          <DialogDescription>
            Salve os critérios atuais para aplicar em um clique pela barra
            lateral.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="filtro-nome">Nome do filtro</Label>
            <Input
              id="filtro-nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: TI - Pregões SP"
              autoFocus
            />
          </div>

          {error && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 border border-red-200">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
