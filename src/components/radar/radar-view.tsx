"use client";

import React, { useState } from "react";
import { AlertTriangle, Loader2, Radar, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UFS_BRASIL } from "@/lib/constants/pncp";
import { formatCurrencyBRL } from "@/lib/licitacoes/format";
import type { PcaItem, PcaQueryResult } from "@/lib/pncp/pca";

export function RadarView({ initialData }: { initialData: PcaQueryResult }) {
  const [items, setItems] = useState<PcaItem[]>(initialData.items);
  const [warning, setWarning] = useState<string | null>(initialData.warning);
  const [ano, setAno] = useState(String(new Date().getFullYear()));
  const [uf, setUf] = useState("ALL");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const sp = new URLSearchParams({ ano });
      if (uf !== "ALL") sp.set("uf", uf);
      if (q.trim()) sp.set("q", q.trim());
      const res = await fetch(`/api/radar?${sp.toString()}`);
      const data = (await res.json()) as PcaQueryResult;
      setItems(data.items ?? []);
      setWarning(data.warning ?? null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1300px] space-y-5 px-4 py-6 sm:px-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
          <Radar className="h-5 w-5 text-blue-600" />
          Radar de PCA (Previsão de Compras Futuras)
        </h1>
        <p className="text-xs text-slate-500">
          Consulta pública do Plano de Contratações Anual no PNCP para
          antecipar demandas antes da publicação do edital.
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-xs"
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filtrar por descrição, órgão ou categoria..."
            className="h-8 pl-8 text-xs"
          />
        </div>

        <Select value={ano} onValueChange={setAno}>
          <SelectTrigger className="h-8 w-[110px] text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[2024, 2025, 2026, 2027].map((y) => (
              <SelectItem key={y} value={String(y)}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={uf} onValueChange={setUf}>
          <SelectTrigger className="h-8 w-[110px] text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todas UFs</SelectItem>
            {UFS_BRASIL.map((state) => (
              <SelectItem key={state} value={state}>
                {state}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button type="submit" variant="primary" size="sm" className="h-8 text-xs" disabled={loading}>
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Search className="h-3.5 w-3.5" />
          )}
          Consultar PCA
        </Button>
      </form>

      {warning && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{warning}</span>
        </div>
      )}

      <Card className="overflow-hidden">
        {items.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Nenhum item do PCA carregado para os filtros atuais.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Órgão / UF</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead className="text-right">Valor Estimado</TableHead>
                <TableHead>Data Desejada</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="text-xs">
                    <div className="font-medium text-slate-900">{item.orgao}</div>
                    <Badge variant="outline" className="mt-0.5 text-[10px]">
                      {item.uf}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">
                    {item.categoria}
                  </TableCell>
                  <TableCell className="text-xs text-slate-700 max-w-md">
                    {item.descricao}
                  </TableCell>
                  <TableCell className="text-right text-xs font-medium tabular-nums whitespace-nowrap">
                    {formatCurrencyBRL(item.valorEstimado)}
                  </TableCell>
                  <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                    {item.dataDesejada ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
