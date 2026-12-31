import { revalidatePath } from "next/cache";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  alertasRegras,
  documentos,
  execucoesSync,
  licitacoes,
  oportunidadeEventos,
  oportunidades,
  type CanalNotificacao,
  type ExecucaoSync,
  type Licitacao,
} from "@/db/schema";
import { calcularStatusDocumento } from "@/lib/documentos/status";
import { calcularScoreGoNoGo } from "@/lib/inteligencia/score";
import { triarLicitacao } from "@/lib/inteligencia/triagem";
import { dispatchNotification } from "@/lib/notifications/dispatcher";
import { getPerfilEmpresa } from "@/lib/perfil/queries";
import { syncPncp } from "@/lib/pncp/sync";
import { syncOptionsAmbiente } from "@/lib/pncp/free-slice";
import { chunkArray, D1_MAX_PARAMS } from "@/lib/db-compat";
import type { LicitacaoAlteracao } from "@/lib/pncp/types";
import { getOrganizationId } from "@/lib/tenant";

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function todayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function matchesRegra(
  lic: Licitacao,
  regra: typeof alertasRegras.$inferSelect,
  score: number,
): boolean {
  if (regra.scoreMinimo !== null && score < regra.scoreMinimo) {
    return false;
  }

  if (regra.ufs.length > 0 && !regra.ufs.includes(lic.uf.toUpperCase())) {
    return false;
  }

  if (
    regra.modalidades.length > 0 &&
    !regra.modalidades.includes(lic.modalidade)
  ) {
    return false;
  }

  const valorNum = lic.valorEstimado ? Number(lic.valorEstimado) : null;
  if (regra.valorMin !== null && valorNum !== null && valorNum < Number(regra.valorMin)) {
    return false;
  }
  if (regra.valorMax !== null && valorNum !== null && valorNum > Number(regra.valorMax)) {
    return false;
  }

  const hay = normalize(`${lic.objeto} ${lic.razaoSocialOrgao} ${lic.municipio ?? ""}`);

  if (regra.palavrasInclusao.length > 0) {
    const anyMatch = regra.palavrasInclusao.some((term) =>
      hay.includes(normalize(term)),
    );
    if (!anyMatch) return false;
  }

  if (regra.palavrasExclusao.length > 0) {
    const excluded = regra.palavrasExclusao.some((term) =>
      hay.includes(normalize(term)),
    );
    if (excluded) return false;
  }

  return true;
}

export async function runMonitor(options: {
  tipo: "MANUAL" | "CRON";
  skipExternalSync?: boolean;
  organizationId?: string;
}): Promise<ExecucaoSync> {
  const organizationId = options.organizationId ?? getOrganizationId();
  const iniciadoAt = new Date();
  const erros: string[] = [];

  let novasLicitacoes = 0;
  let licitacoesAtualizadas = 0;
  let alertasGerados = 0;
  let alteracoesDetectadas: LicitacaoAlteracao[] = [];
  let novasIdsSync: string[] | null = null;
  let execucaoSyncId: string | null = null;

  // 1. Varredura PNCP confiável (janela incremental desde o checkpoint,
  // paginação até o fim, cobertura gravada em execucoes_sync).
  if (!options.skipExternalSync) {
    try {
      const syncSummary = await syncPncp({ tipo: options.tipo, ...syncOptionsAmbiente() });
      novasLicitacoes = syncSummary.novasLicitacoes;
      licitacoesAtualizadas = syncSummary.licitacoesAtualizadas;
      alteracoesDetectadas = syncSummary.alteracoes;
      novasIdsSync = syncSummary.novasIds;
      execucaoSyncId = syncSummary.execucaoId;
      if (!syncSummary.coberturaCompleta) {
        erros.push(
          `PNCP sync parcial (${syncSummary.registrosRecebidos}/${syncSummary.totalEsperado} registros na janela ${syncSummary.janelaInicio}..${syncSummary.janelaFim})`,
        );
      }
    } catch (err) {
      erros.push(
        `PNCP sync falhou: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  const dateKey = todayKey(iniciadoAt);

  // Carrega dados de apoio (perfil + saúde do cofre)
  const [perfil, allDocs] = await Promise.all([
    getPerfilEmpresa(organizationId),
    db
      .select()
      .from(documentos)
      .where(eq(documentos.organizationId, organizationId)),
  ]);

  let vencidos = 0;
  let criticos = 0;
  for (const d of allDocs) {
    const st = calcularStatusDocumento(d.dataValidade, iniciadoAt);
    if (st.status === "VENCIDO") vencidos += 1;
    if (st.status === "CRITICO") criticos += 1;
  }

  // 2. Detectar alterações em licitações que estão no Kanban
  try {
    if (alteracoesDetectadas.length > 0) {
      const changedIds = alteracoesDetectadas.map((a) => a.licitacaoId);
      const opsNoKanban = [];
      for (const idChunk of chunkArray(changedIds, D1_MAX_PARAMS)) {
        opsNoKanban.push(
          ...(await db
            .select({
              opId: oportunidades.id,
              licitacaoId: oportunidades.licitacaoId,
            })
            .from(oportunidades)
            .where(
              and(
                eq(oportunidades.organizationId, organizationId),
                inArray(oportunidades.licitacaoId, idChunk),
              ),
            )),
        );
      }
      const opByLic = new Map(opsNoKanban.map((o) => [o.licitacaoId, o.opId]));

      for (const alt of alteracoesDetectadas) {
        const opId = opByLic.get(alt.licitacaoId);
        if (!opId) continue;

        const { createdInApp } = await dispatchNotification(
          {
            organizationId,
            tipo: "ALTERACAO_EDITAL",
            titulo: `Alteração detectada: ${alt.razaoSocialOrgao}`,
            mensagem: `Campos alterados no PNCP (${alt.numeroControlePNCP}): ${alt.camposAlterados.join(", ")}.`,
            linkInterno: `/kanban?open=${opId}`,
            licitacaoId: alt.licitacaoId,
            chaveDedup: `alt:${alt.licitacaoId}:${alt.camposAlterados.join(",")}:${dateKey}`,
          },
          ["IN_APP"],
        );
        if (createdInApp) alertasGerados += 1;
      }
    }
  } catch (err) {
    erros.push(
      `Detecção de alterações: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  // 3. Avaliar alertas_regras ativas contra licitações recentes
  try {
    const regrasAtivas = await db
      .select()
      .from(alertasRegras)
      .where(
        and(
          eq(alertasRegras.organizationId, organizationId),
          eq(alertasRegras.ativo, true),
        ),
      );

    // Candidatas: as novas desta varredura; sem sync, as reais recentes.
    // A triagem PrimeUp é a régua base; regras de alerta filtram além dela.
    const candidatas =
      novasIdsSync !== null
        ? novasIdsSync.length > 0
          ? (
              await Promise.all(
                chunkArray(novasIdsSync, D1_MAX_PARAMS).map((idChunk) =>
                  db
                    .select()
                    .from(licitacoes)
                    .where(inArray(licitacoes.id, idChunk)),
                ),
              )
            ).flat()
          : []
        : await db
            .select()
            .from(licitacoes)
            .where(eq(licitacoes.origem, "PNCP"))
            .orderBy(desc(licitacoes.createdAt))
            .limit(500);

    const aprovadas = candidatas
      .map((lic) => ({ lic, triagem: triarLicitacao(lic, iniciadoAt) }))
      .filter((x) => x.triagem.aprovada);

    if (regrasAtivas.length === 0) {
      for (const { lic, triagem } of aprovadas) {
        const scoreResult = calcularScoreGoNoGo(
          lic,
          perfil,
          { vencidos, criticos },
          iniciadoAt,
        );
        const { createdInApp } = await dispatchNotification(
          {
            organizationId,
            tipo: "NOVA_LICITACAO",
            titulo: `[${triagem.familia}] ${lic.razaoSocialOrgao}`,
            mensagem: `${lic.objeto.slice(0, 140)}${lic.objeto.length > 140 ? "…" : ""} · ${triagem.motivos.join(" · ")} · Score ${scoreResult.score}% (${scoreResult.label})`,
            linkInterno: `/licitacoes/${lic.id}`,
            licitacaoId: lic.id,
            chaveDedup: `triagem:lic:${lic.id}`,
          },
          ["IN_APP"],
        );
        if (createdInApp) alertasGerados += 1;
      }
    } else {
      for (const regra of regrasAtivas) {
        let regraDisparou = false;
        const canais = (
          regra.canais.length > 0 ? regra.canais : ["IN_APP"]
        ) as CanalNotificacao[];

        for (const { lic } of aprovadas) {
          const scoreResult = calcularScoreGoNoGo(
            lic,
            perfil,
            { vencidos, criticos },
            iniciadoAt,
          );
          if (!matchesRegra(lic, regra, scoreResult.score)) continue;

          const { createdInApp } = await dispatchNotification(
            {
              organizationId,
              tipo: "NOVA_LICITACAO",
              titulo: `[${regra.nome}] ${lic.razaoSocialOrgao}`,
              mensagem: `${lic.objeto.slice(0, 140)}${lic.objeto.length > 140 ? "…" : ""} · Score ${scoreResult.score}% (${scoreResult.label})`,
              linkInterno: `/licitacoes/${lic.id}`,
              licitacaoId: lic.id,
              chaveDedup: `regra:${regra.id}:lic:${lic.id}`,
            },
            canais,
          );

          if (createdInApp) {
            alertasGerados += 1;
            regraDisparou = true;
          }
        }

        if (regraDisparou) {
          await db
            .update(alertasRegras)
            .set({ ultimoDisparoAt: new Date(), updatedAt: new Date() })
            .where(eq(alertasRegras.id, regra.id));
        }
      }
    }
  } catch (err) {
    erros.push(
      `Avaliação de regras: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  // 4. Certidões do Cofre vencidas ou críticas (<= 7 dias) — máx. 1x por doc por dia
  try {
    for (const doc of allDocs) {
      const st = calcularStatusDocumento(doc.dataValidade, iniciadoAt);
      if (st.status !== "VENCIDO" && st.status !== "CRITICO") continue;

      const { createdInApp } = await dispatchNotification(
        {
          organizationId,
          tipo: "CERTIDAO_VENCIMENTO",
          titulo:
            st.status === "VENCIDO"
              ? `Certidão vencida: ${doc.nome}`
              : `Certidão crítica: ${doc.nome}`,
          mensagem: `${st.detalhe}. Atualize o arquivo no Cofre de Documentos para evitar inabilitação.`,
          linkInterno: "/documentos",
          chaveDedup: `cert:${doc.id}:${dateKey}`,
        },
        ["IN_APP"],
      );
      if (createdInApp) alertasGerados += 1;
    }
  } catch (err) {
    erros.push(
      `Verificação de certidões: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  // 5. Prazos / aberturas nas próximas 48h das oportunidades ativas
  try {
    const limite48h = iniciadoAt.getTime() + 48 * 60 * 60 * 1000;
    const opsAtivas = await db
      .select({
        opId: oportunidades.id,
        licId: licitacoes.id,
        orgao: licitacoes.razaoSocialOrgao,
        abertura: licitacoes.dataAberturaProposta,
      })
      .from(oportunidades)
      .innerJoin(licitacoes, eq(oportunidades.licitacaoId, licitacoes.id))
      .where(
        and(
          eq(oportunidades.organizationId, organizationId),
          inArray(oportunidades.status, [
            "TRIAGEM",
            "ANALISE",
            "PROPOSTA",
            "DISPUTA",
          ]),
        ),
      );

    for (const op of opsAtivas) {
      if (!op.abertura) continue;
      const t = op.abertura.getTime();
      if (t >= iniciadoAt.getTime() && t <= limite48h) {
        const { createdInApp } = await dispatchNotification(
          {
            organizationId,
            tipo: "PRAZO_PROXIMO",
            titulo: `Abertura em < 48h: ${op.orgao}`,
            mensagem: `Proposta agendada para ${new Intl.DateTimeFormat("pt-BR", {
              dateStyle: "short",
              timeStyle: "short",
            }).format(op.abertura)}.`,
            linkInterno: `/kanban?open=${op.opId}`,
            licitacaoId: op.licId,
            chaveDedup: `prazo:abertura:${op.opId}:${dateKey}`,
          },
          ["IN_APP"],
        );
        if (createdInApp) alertasGerados += 1;
      }
    }

    const evRows = await db
      .select({
        evId: oportunidadeEventos.id,
        titulo: oportunidadeEventos.titulo,
        dataHora: oportunidadeEventos.dataHora,
        opId: oportunidades.id,
        licId: oportunidades.licitacaoId,
      })
      .from(oportunidadeEventos)
      .innerJoin(
        oportunidades,
        eq(oportunidadeEventos.oportunidadeId, oportunidades.id),
      )
      .where(
        and(
          eq(oportunidades.organizationId, organizationId),
          eq(oportunidadeEventos.concluido, false),
        ),
      );

    for (const ev of evRows) {
      const t = ev.dataHora.getTime();
      if (t >= iniciadoAt.getTime() && t <= limite48h) {
        const { createdInApp } = await dispatchNotification(
          {
            organizationId,
            tipo: "PRAZO_PROXIMO",
            titulo: `Prazo em < 48h: ${ev.titulo}`,
            mensagem: `Evento agendado para ${new Intl.DateTimeFormat("pt-BR", {
              dateStyle: "short",
              timeStyle: "short",
            }).format(ev.dataHora)}.`,
            linkInterno: `/kanban?open=${ev.opId}`,
            licitacaoId: ev.licId,
            chaveDedup: `prazo:evento:${ev.evId}:${dateKey}`,
          },
          ["IN_APP"],
        );
        if (createdInApp) alertasGerados += 1;
      }
    }
  } catch (err) {
    erros.push(
      `Verificação de prazos: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  // 6. Gravar resultado em execucoes_sync. Quando a varredura já gravou a
  // execução (com cobertura), só completa alertas/status nela.
  const status: "OK" | "PARCIAL" | "ERRO" =
    erros.length === 0 ? "OK" : erros.length < 4 ? "PARCIAL" : "ERRO";

  const [execucao] = execucaoSyncId
    ? await db
        .update(execucoesSync)
        .set({
          status,
          alertasGerados,
          erroDetalhe: erros.length > 0 ? erros.join(" | ") : null,
          finalizadoAt: new Date(),
        })
        .where(eq(execucoesSync.id, execucaoSyncId))
        .returning()
    : await db
        .insert(execucoesSync)
        .values({
          tipo: options.tipo,
          status,
          novasLicitacoes,
          licitacoesAtualizadas,
          alertasGerados,
          erroDetalhe: erros.length > 0 ? erros.join(" | ") : null,
          iniciadoAt,
          finalizadoAt: new Date(),
        })
        .returning();

  try {
    revalidatePath("/", "layout");
    revalidatePath("/alertas");
  } catch {
    // pode ser chamado fora de request context
  }

  return execucao;
}
