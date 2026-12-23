import Link from "next/link";
import { Building2, Calendar, ExternalLink, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  formatCurrencyBRL,
  formatDateTimePtBr,
} from "@/lib/licitacoes/format";
import type { LicitacaoComOportunidade } from "@/lib/licitacoes/queries";
import { DeadlineBadge } from "./deadline-badge";
import { KanbanActionButton } from "./kanban-action-button";
import { ScoreBadge } from "@/components/inteligencia/score-badge";

export function LicitacaoCard({
  item,
}: {
  item: LicitacaoComOportunidade;
}) {
  return (
    <Card className="p-5 transition-all hover:border-slate-300 hover:shadow-sm">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="info">{item.modalidade}</Badge>
              {item.srp && <Badge variant="secondary">SRP</Badge>}
              <DeadlineBadge target={item.dataEncerramentoProposta} />
              <ScoreBadge score={item.goNoGo} />
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                <Building2 className="h-3.5 w-3.5 text-slate-400" />
                {item.razaoSocialOrgao}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {item.municipio ? `${item.municipio} — ${item.uf}` : item.uf}
              </span>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-[11px] uppercase tracking-wide text-slate-500">
              Valor estimado
            </div>
            <div className="text-base font-semibold text-slate-900">
              {formatCurrencyBRL(item.valorEstimado)}
            </div>
          </div>
        </div>

        <p className="line-clamp-3 text-sm leading-relaxed text-slate-700">
          {item.objeto}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              Abertura: <strong className="font-medium text-slate-700">{formatDateTimePtBr(item.dataAberturaProposta)}</strong>
            </span>
            <span>
              Encerramento:{" "}
              <strong className="font-medium text-slate-700">
                {formatDateTimePtBr(item.dataEncerramentoProposta)}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <KanbanActionButton
              licitacaoId={item.id}
              initialOportunidadeId={item.oportunidadeId}
              initialStatus={item.oportunidadeStatus}
              initialFavorito={item.oportunidadeFavorito}
              compact
            />

            <Button asChild variant="outline" size="sm" className="h-7 text-xs">
              <Link href={`/licitacoes/${item.id}`}>Ver detalhes</Link>
            </Button>

            {item.urlEdital && (
              <Button asChild variant="ghost" size="sm" className="h-7 text-xs text-blue-600 hover:text-blue-700 hover:bg-blue-50">
                <a
                  href={item.urlEdital}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Edital oficial
                  <ExternalLink className="h-3 w-3" />
                </a>
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
