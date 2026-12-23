import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Calendar,
  ExternalLink,
  MapPin,
} from "lucide-react";
import { CopyPncpButton } from "@/components/licitacoes/copy-pncp-button";
import { DeadlineBadge } from "@/components/licitacoes/deadline-badge";
import { ItensTable } from "@/components/licitacoes/itens-table";
import { KanbanActionButton } from "@/components/licitacoes/kanban-action-button";
import { ScoreBadge } from "@/components/inteligencia/score-badge";
import { AnaliseEditalPanel } from "@/components/ai/analise-edital-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  formatCNPJ,
  formatCurrencyBRL,
  formatDateTimePtBr,
} from "@/lib/licitacoes/format";
import { getLicitacaoById } from "@/lib/licitacoes/queries";
import {
  buildPncpEditalUrl,
  parseNumeroControlePNCP,
} from "@/lib/pncp/mapper";
import { syncLicitacaoItens } from "@/lib/pncp/sync-items";

export const dynamic = "force-dynamic";

export default async function LicitacaoDetalhesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let data = await getLicitacaoById(id);

  if (!data) {
    notFound();
  }

  // Lazy sync de itens sob demanda caso nunca tenham sido buscados
  if (!data.licitacao.itensSincronizadosEm) {
    try {
      await syncLicitacaoItens(id, { force: false });
      const refreshed = await getLicitacaoById(id);
      if (refreshed) data = refreshed;
    } catch {
      // Mantém visualização mesmo se a API externa do PNCP estiver indisponível
    }
  }

  const { licitacao, itens } = data;
  const parsed = parseNumeroControlePNCP(licitacao.numeroControlePNCP);
  const pncpUrl =
    parsed || (licitacao.anoCompra && licitacao.sequencialCompra)
      ? buildPncpEditalUrl(
          licitacao.cnpjOrgao || parsed?.cnpj || "",
          licitacao.anoCompra ?? parsed?.ano ?? new Date().getFullYear(),
          licitacao.sequencialCompra ?? parsed?.sequencial ?? 1,
        )
      : null;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2 text-slate-600">
          <Link href="/buscar">
            <ArrowLeft className="h-4 w-4" />
            Voltar para busca
          </Link>
        </Button>

        <KanbanActionButton
          licitacaoId={licitacao.id}
          initialOportunidadeId={licitacao.oportunidadeId}
          initialStatus={licitacao.oportunidadeStatus}
          initialFavorito={licitacao.oportunidadeFavorito}
        />
      </div>

      <Card className="p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="info">{licitacao.modalidade}</Badge>
              <Badge variant="outline">{licitacao.status}</Badge>
              {licitacao.srp && <Badge variant="secondary">SRP</Badge>}
              <DeadlineBadge target={licitacao.dataEncerramentoProposta} />
              <ScoreBadge score={licitacao.goNoGo} />
            </div>

            <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
              <Building2 className="h-5 w-5 text-slate-400 shrink-0" />
              {licitacao.razaoSocialOrgao}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
              <span>CNPJ: {formatCNPJ(licitacao.cnpjOrgao)}</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {licitacao.municipio
                  ? `${licitacao.municipio} — ${licitacao.uf}`
                  : licitacao.uf}
              </span>
              {licitacao.numeroCompra && (
                <span>Edital/Compra: {licitacao.numeroCompra}</span>
              )}
              {licitacao.modoDisputa && (
                <span>Modo de disputa: {licitacao.modoDisputa}</span>
              )}
            </div>

            <div className="pt-1 flex items-center gap-2 text-xs text-slate-500">
              <span>Controle PNCP:</span>
              <CopyPncpButton value={licitacao.numeroControlePNCP} />
            </div>
          </div>

          <div className="text-left sm:text-right shrink-0">
            <div className="text-xs uppercase tracking-wide text-slate-500">
              Valor total estimado
            </div>
            <div className="text-2xl font-bold text-slate-900">
              {formatCurrencyBRL(licitacao.valorEstimado)}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
            Objeto da Licitação
          </div>
          <p className="text-sm leading-relaxed text-slate-800 whitespace-pre-line">
            {licitacao.objeto}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { label: "Publicação no PNCP", value: licitacao.dataPublicacao },
            {
              label: "Abertura de propostas",
              value: licitacao.dataAberturaProposta,
            },
            {
              label: "Encerramento de propostas",
              value: licitacao.dataEncerramentoProposta,
            },
          ].map((dt) => (
            <div
              key={dt.label}
              className="rounded-lg border border-slate-200 bg-white p-3"
            >
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Calendar className="h-3.5 w-3.5" />
                {dt.label}
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-900">
                {formatDateTimePtBr(dt.value)}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {licitacao.urlEdital && (
            <Button asChild variant="primary" size="sm">
              <a
                href={licitacao.urlEdital}
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir edital oficial
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </Button>
          )}
          {pncpUrl && pncpUrl !== licitacao.urlEdital && (
            <Button asChild variant="outline" size="sm">
              <a href={pncpUrl} target="_blank" rel="noopener noreferrer">
                Ver no PNCP
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </Button>
          )}
        </div>
      </Card>

      <Card className="p-6">
        <ItensTable
          licitacaoId={licitacao.id}
          initialItens={itens}
          syncedAt={licitacao.itensSincronizadosEm?.toISOString() ?? null}
        />
      </Card>

      <Card className="p-6">
        <AnaliseEditalPanel licitacaoId={licitacao.id} />
      </Card>
    </div>
  );
}
