"use client";

import React, { useState } from "react";
import { RefreshCw } from "lucide-react";
import type { ItemLicitacao } from "@/db/schema";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrencyBRL, formatNumberPtBr } from "@/lib/licitacoes/format";

interface ItensTableProps {
  licitacaoId: string;
  initialItens: ItemLicitacao[];
  syncedAt: string | null;
}

export function ItensTable({
  licitacaoId,
  initialItens,
  syncedAt,
}: ItensTableProps) {
  const [itens, setItens] = useState<ItemLicitacao[]>(initialItens);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<string | null>(syncedAt);

  const handleSync = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/licitacoes/${licitacaoId}/itens/sync`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Erro ao atualizar itens.");
      }
      setItens(data.itens ?? []);
      setLastSync(new Date().toISOString());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao sincronizar.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Itens da Licitação ({itens.length})
          </h2>
          {lastSync && (
            <p className="text-xs text-slate-500">
              Última sincronização:{" "}
              {new Intl.DateTimeFormat("pt-BR", {
                dateStyle: "short",
                timeStyle: "short",
              }).format(new Date(lastSync))}
            </p>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleSync}
          disabled={loading}
        >
          <RefreshCw className={loading ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
          Atualizar itens do PNCP
        </Button>
      </div>

      {error && (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      {itens.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-sm text-slate-500">
          Nenhum item sincronizado localmente ainda. Clique em{" "}
          <strong>Atualizar itens do PNCP</strong> para tentar importar da API
          oficial.
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">#</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead className="text-right">Qtd.</TableHead>
                <TableHead>Unid.</TableHead>
                <TableHead className="text-right">Valor Unit. Est.</TableHead>
                <TableHead className="text-right">Valor Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {itens.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-mono text-xs text-slate-500">
                    {item.numeroItem}
                  </TableCell>
                  <TableCell className="min-w-[260px] text-sm text-slate-800">
                    {item.descricao}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-sm">
                    {formatNumberPtBr(item.quantidade, 2)}
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">
                    {item.unidade ?? "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-sm">
                    {formatCurrencyBRL(item.valorUnitarioEstimado)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-sm font-medium text-slate-900">
                    {formatCurrencyBRL(item.valorTotal)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
