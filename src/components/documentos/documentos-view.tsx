"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";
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
import {
  DOCUMENTO_CATEGORIA_LABELS,
  DOCUMENTO_CATEGORIA_OPTIONS,
} from "@/lib/constants/gestao";
import type {
  DocumentoComStatus,
  DocumentosResumo,
} from "@/lib/documentos/queries";
import { formatBytes, formatDatePtBr } from "@/lib/licitacoes/format";
import { DocumentoFormDialog } from "./documento-form-dialog";
import { DocumentoStatusBadge } from "./documento-status-badge";

interface DocumentosViewProps {
  initialItems: DocumentoComStatus[];
  initialResumo: DocumentosResumo;
}

export function DocumentosView({
  initialItems,
  initialResumo,
}: DocumentosViewProps) {
  const router = useRouter();
  const [items, setItems] = useState<DocumentoComStatus[]>(initialItems);
  const [resumo, setResumo] = useState<DocumentosResumo>(initialResumo);

  const [search, setSearch] = useState("");
  const [categoria, setCategoria] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DocumentoComStatus | null>(null);

  const reload = async () => {
    const res = await fetch("/api/documentos");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
      setResumo(data.resumo ?? initialResumo);
    }
    router.refresh();
  };

  const filtered = useMemo(() => {
    return items.filter((doc) => {
      if (categoria !== "ALL" && doc.categoria !== categoria) return false;
      if (statusFilter !== "ALL" && doc.statusValidade !== statusFilter) {
        return false;
      }
      if (search.trim()) {
        const needle = search.trim().toLowerCase();
        const hay = [
          doc.nome,
          doc.orgaoEmissor ?? "",
          doc.numeroDocumento ?? "",
          DOCUMENTO_CATEGORIA_LABELS[doc.categoria],
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [items, categoria, statusFilter, search]);

  const handleDelete = async (doc: DocumentoComStatus) => {
    if (!window.confirm(`Excluir "${doc.nome}" do cofre?`)) return;
    const res = await fetch(`/api/documentos/${doc.id}`, { method: "DELETE" });
    if (res.ok) {
      await reload();
    }
  };

  const summaryCards = [
    {
      label: "Total de documentos",
      value: resumo.total,
      icon: FileText,
      color: "text-slate-700 bg-slate-100",
    },
    {
      label: "Válidos (> 30 dias)",
      value: resumo.validos,
      icon: CheckCircle2,
      color: "text-emerald-700 bg-emerald-100",
    },
    {
      label: "Vencendo em 30 dias",
      value: resumo.vencendo30d,
      icon: AlertTriangle,
      color: "text-amber-700 bg-amber-100",
    },
    {
      label: "Vencidos",
      value: resumo.vencidos,
      icon: ShieldAlert,
      color: "text-red-700 bg-red-100",
    },
  ];

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Cofre de Certidões e Habilitação
          </h1>
          <p className="text-xs text-slate-500">
            Centralize documentos de habilitação e monitore vencimentos em tempo
            real. Certidões vencidas ou vencendo em até 7 dias geram alerta no
            menu.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Novo Documento
        </Button>
      </div>

      {/* Cards de resumo */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="p-4 flex items-center gap-3">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${card.color}`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <div className="text-xs text-slate-500">{card.label}</div>
                <div className="text-2xl font-bold text-slate-900 tabular-nums">
                  {card.value}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar nome, órgão emissor ou número..."
            className="h-8 pl-8 text-xs"
          />
        </div>

        <Select value={categoria} onValueChange={setCategoria}>
          <SelectTrigger className="h-8 w-[190px] text-xs">
            <SelectValue placeholder="Categoria" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todas categorias</SelectItem>
            {DOCUMENTO_CATEGORIA_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-8 w-[170px] text-xs">
            <SelectValue placeholder="Status de validade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todos os status</SelectItem>
            <SelectItem value="VENCIDO">Vencido</SelectItem>
            <SelectItem value="CRITICO">Crítico (≤ 7 dias)</SelectItem>
            <SelectItem value="ATENCAO">Atenção (≤ 30 dias)</SelectItem>
            <SelectItem value="VALIDO">Válido (&gt; 30 dias)</SelectItem>
            <SelectItem value="SEM_VALIDADE">Sem validade</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Tabela */}
      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Nenhum documento encontrado para os filtros aplicados.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Documento</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Órgão / Nº</TableHead>
                <TableHead>Emissão</TableHead>
                <TableHead>Validade</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Tamanho</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell>
                    <div className="font-medium text-slate-900">{doc.nome}</div>
                    {doc.observacoes && (
                      <div className="text-xs text-slate-500 line-clamp-1">
                        {doc.observacoes}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-slate-600 whitespace-nowrap">
                    {DOCUMENTO_CATEGORIA_LABELS[doc.categoria]}
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">
                    <div>{doc.orgaoEmissor ?? "—"}</div>
                    {doc.numeroDocumento && (
                      <div className="font-mono text-[11px] text-slate-400">
                        {doc.numeroDocumento}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-xs whitespace-nowrap">
                    {formatDatePtBr(doc.dataEmissao)}
                  </TableCell>
                  <TableCell className="text-xs font-medium whitespace-nowrap">
                    {formatDatePtBr(doc.dataValidade)}
                  </TableCell>
                  <TableCell>
                    <DocumentoStatusBadge
                      label={doc.statusLabel}
                      detalhe={doc.statusDetalhe}
                      badgeClass={doc.statusBadgeClass}
                      showDetalhe
                    />
                  </TableCell>
                  <TableCell className="text-right text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {formatBytes(doc.tamanhoBytes)}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <Button asChild variant="ghost" size="icon-sm" title="Download">
                        <a href={`/api/documentos/${doc.id}/download`}>
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title="Editar / Substituir versão"
                        onClick={() => {
                          setEditing(doc);
                          setDialogOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title="Excluir"
                        onClick={() => handleDelete(doc)}
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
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

      <DocumentoFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editing={editing}
        onSaved={reload}
      />
    </div>
  );
}
