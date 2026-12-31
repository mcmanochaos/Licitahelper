import Link from "next/link";
import { and, eq, inArray, sql } from "drizzle-orm";
import {
  ArrowRight,
  KanbanSquare,
  Mail,
  MessageSquareWarning,
  ShieldAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { db } from "@/db";
import { oportunidades } from "@/db/schema";
import {
  countBoletimNaoLidos,
  listBoletimItens,
} from "@/lib/boletins/queries";
import { countChatNaoLidas, listChatMonitoramentos } from "@/lib/chat/queries";
import { listDocumentosComStatus } from "@/lib/documentos/queries";
import { formatCurrencyBRL } from "@/lib/licitacoes/format";
import { getOrganizationId } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function PainelPage() {
  const orgId = getOrganizationId();

  const [
    boletimNaoLidos,
    chatNaoLidas,
    docsData,
    [{ favoritasAtivas }],
    recentBoletim,
    monitoramentos,
  ] = await Promise.all([
    countBoletimNaoLidos(orgId),
    countChatNaoLidas(orgId),
    listDocumentosComStatus({}, orgId),
    db
      .select({ favoritasAtivas: sql<number>`cast(count(*) as integer)` })
      .from(oportunidades)
      .where(
        and(
          eq(oportunidades.organizationId, orgId),
          eq(oportunidades.favorito, true),
          inArray(oportunidades.status, [
            "TRIAGEM",
            "ANALISE",
            "PROPOSTA",
            "DISPUTA",
          ]),
        ),
      ),
    listBoletimItens({ limit: 5 }, orgId),
    listChatMonitoramentos(orgId),
  ]);

  const cards = [
    {
      label: "Boletins não lidos",
      value: boletimNaoLidos,
      href: "/boletim",
      icon: Mail,
      accent: "bg-blue-100 text-blue-700",
      hint: "09h · 13h · 18h",
    },
    {
      label: "Favoritas ativas",
      value: Number(favoritasAtivas ?? 0),
      href: "/kanban",
      icon: KanbanSquare,
      accent: "bg-amber-100 text-amber-700",
      hint: "No pipeline Kanban",
    },
    {
      label: "Mensagens no chat",
      value: chatNaoLidas,
      href: "/chat",
      icon: MessageSquareWarning,
      accent: "bg-red-100 text-red-700",
      hint: "Não lidas do pregoeiro",
    },
    {
      label: "Documentos vencendo",
      value: docsData.resumo.vencidos + docsData.resumo.vencendo30d,
      href: "/documentos",
      icon: ShieldAlert,
      accent: "bg-orange-100 text-orange-700",
      hint: `${docsData.resumo.vencidos} vencido(s) · ${docsData.resumo.vencendo30d} ≤ 30d`,
    },
  ];

  return (
    <div className="mx-auto max-w-[1300px] space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Painel</h1>
          <p className="text-xs text-slate-500">
            Resumo operacional dos 4 pilares: Boletins, Favoritas, Análise IA e
            Chat do Pregoeiro.
          </p>
        </div>

        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/buscar">Buscar licitações</Link>
          </Button>
          <Button asChild variant="primary" size="sm">
            <Link href="/boletim">Abrir Boletim</Link>
          </Button>
        </div>
      </div>

      {/* 4 cards principais */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} href={card.href}>
              <Card className="p-5 transition-all hover:border-blue-300 hover:shadow-sm">
                <div className="flex items-center justify-between">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-lg ${card.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-300" />
                </div>
                <div className="mt-4 text-3xl font-bold text-slate-900 tabular-nums">
                  {card.value}
                </div>
                <div className="mt-1 text-sm font-medium text-slate-700">
                  {card.label}
                </div>
                <div className="text-xs text-slate-400">{card.hint}</div>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Prévia enxuta */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Últimos itens do Boletim
            </h2>
            <Link
              href="/boletim"
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              Ver todos →
            </Link>
          </div>
          {recentBoletim.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              Nenhum boletim gerado ainda. Clique em &ldquo;Abrir Boletim&rdquo;
              para gerar o primeiro.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentBoletim.map((item) => (
                <Link
                  key={item.id}
                  href={`/licitacoes/${item.licitacaoId}`}
                  className="block py-2.5 hover:bg-slate-50 rounded px-1"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800 line-clamp-1">
                      {item.licitacao.razaoSocialOrgao}
                    </span>
                    <Badge variant={item.lido ? "secondary" : "info"} className="text-[10px]">
                      {item.boletimSlot}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">
                    {item.licitacao.objeto} ·{" "}
                    {formatCurrencyBRL(item.licitacao.valorEstimado)}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Salas de Chat monitoradas
            </h2>
            <Link
              href="/chat"
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              Abrir central →
            </Link>
          </div>
          {monitoramentos.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              Nenhum chat monitorado ainda. Ative pelo Kanban ou na Central de
              Chat.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {monitoramentos.slice(0, 5).map((mon) => (
                <Link
                  key={mon.id}
                  href={`/chat?mon=${mon.id}`}
                  className="flex items-center justify-between gap-2 py-2.5 hover:bg-slate-50 rounded px-1 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 truncate">
                      {mon.orgao}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {mon.portal} · {mon.uf}
                    </div>
                  </div>
                  {mon.naoLidas > 0 ? (
                    <Badge
                      variant={
                        mon.criticasNaoLidas > 0 ? "destructive" : "info"
                      }
                      className="text-[10px]"
                    >
                      {mon.naoLidas} nova(s)
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-[10px]">
                      Em dia
                    </Badge>
                  )}
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
