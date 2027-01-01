import { and, desc, eq, gte, inArray, isNull, notInArray, or } from "drizzle-orm";
import { db } from "@/db";
import {
  alertasRegras,
  boletimItens,
  boletins,
  documentos,
  execucoesSync,
  licitacoes,
  type Boletim,
  type BoletimSlot,
  type CanalNotificacao,
  type Licitacao,
} from "@/db/schema";
import { calcularStatusDocumento } from "@/lib/documentos/status";
import { calcularScoreGoNoGo } from "@/lib/inteligencia/score";
import {
  ordenarPorRelevanciaPrazo,
  triarLicitacao,
  type ResultadoTriagem,
} from "@/lib/inteligencia/triagem";
import { dispatchNotification } from "@/lib/notifications/dispatcher";
import { getPerfilEmpresa } from "@/lib/perfil/queries";
import { syncPncp } from "@/lib/pncp/sync";
import { syncOptionsAmbiente } from "@/lib/pncp/free-slice";
import { chunkArray } from "@/lib/db-compat";
import { IS_D1 } from "@/db/schema";
import { getOrganizationId } from "@/lib/tenant";

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function getSaoPauloDateAndSlot(date: Date = new Date()): {
  dataReferencia: string;
  slotAuto: BoletimSlot;
} {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const dataReferencia = `${get("year")}-${get("month")}-${get("day")}`;
  const hour = Number(get("hour"));

  let slotAuto: BoletimSlot = "09H";
  if (hour >= 17) slotAuto = "18H";
  else if (hour >= 12) slotAuto = "13H";
  else slotAuto = "09H";

  return { dataReferencia, slotAuto };
}

function matchesRegra(
  lic: Licitacao,
  regra: typeof alertasRegras.$inferSelect,
  score: number,
): boolean {
  if (regra.scoreMinimo !== null && score < regra.scoreMinimo) return false;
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
  if (
    regra.valorMin !== null &&
    valorNum !== null &&
    valorNum < Number(regra.valorMin)
  ) {
    return false;
  }
  if (
    regra.valorMax !== null &&
    valorNum !== null &&
    valorNum > Number(regra.valorMax)
  ) {
    return false;
  }

  const hay = normalize(
    `${lic.objeto} ${lic.razaoSocialOrgao} ${lic.municipio ?? ""}`,
  );
  if (regra.palavrasInclusao.length > 0) {
    const ok = regra.palavrasInclusao.some((t) => hay.includes(normalize(t)));
    if (!ok) return false;
  }
  if (regra.palavrasExclusao.length > 0) {
    const ex = regra.palavrasExclusao.some((t) => hay.includes(normalize(t)));
    if (ex) return false;
  }
  return true;
}

export interface ItemSelecionadoBoletim {
  licitacao: Licitacao;
  triagem: ResultadoTriagem;
  regraAlertaId: string | null;
}

/**
 * Seleção do boletim (pura, testável): só entra quem passa na triagem
 * PrimeUp; regras de alerta ativas, quando existem, filtram além disso.
 * Ordena por relevância e prazo, com teto para não virar enxurrada.
 */
export function selecionarParaBoletim(params: {
  candidatos: Licitacao[];
  regrasAtivas: (typeof alertasRegras.$inferSelect)[];
  scoreDe: (lic: Licitacao) => number;
  referencia?: Date;
  limite?: number;
}): ItemSelecionadoBoletim[] {
  const referencia = params.referencia ?? new Date();
  const aprovados: (ItemSelecionadoBoletim & {
    dataEncerramentoProposta: Date | null;
  })[] = [];

  for (const lic of params.candidatos) {
    const triagem = triarLicitacao(lic, referencia);
    if (!triagem.aprovada) continue;

    let regraAlertaId: string | null = null;
    if (params.regrasAtivas.length > 0) {
      const matched = params.regrasAtivas.find((r) =>
        matchesRegra(lic, r, params.scoreDe(lic)),
      );
      if (!matched) continue;
      regraAlertaId = matched.id;
    }

    aprovados.push({
      licitacao: lic,
      triagem,
      regraAlertaId,
      dataEncerramentoProposta: lic.dataEncerramentoProposta,
    });
  }

  return ordenarPorRelevanciaPrazo(aprovados).slice(
    0,
    params.limite ?? 100,
  );
}


/** Janela em que um sync recente dispensa o boletim de sincronizar de novo. */
export const SYNC_RECENTE_MS = 60 * 60 * 1000;

/** true se a última execução de sync terminou há menos de 1 hora. Pura, testável. */
export function syncRecente(
  ultimaExecucao: { finalizadoAt: Date | null; iniciadoAt: Date } | null,
  agora: Date,
): boolean {
  if (!ultimaExecucao) return false;
  const referencia = ultimaExecucao.finalizadoAt ?? ultimaExecucao.iniciadoAt;
  const idade = agora.getTime() - referencia.getTime();
  return idade >= 0 && idade < SYNC_RECENTE_MS;
}

export async function gerarBoletim(options: {
  slot?: BoletimSlot;
  skipExternalSync?: boolean;
  organizationId?: string;
} = {}): Promise<{ boletim: Boletim; warning: string | null }> {
  const organizationId = options.organizationId ?? getOrganizationId();
  const now = new Date();
  const { dataReferencia, slotAuto } = getSaoPauloDateAndSlot(now);
  const slot: BoletimSlot = options.slot ?? slotAuto;
  let warning: string | null = null;

  // 1. Varredura PNCP confiável (janela incremental desde o checkpoint).
  // Se o monitor horário rodou na última hora, não sincroniza de novo:
  // varredura duplicada só consome escrita do D1 (teto diário do Free).
  let pularSync = options.skipExternalSync ?? false;
  if (!pularSync) {
    const [ultimaExecucao] = await db
      .select({
        finalizadoAt: execucoesSync.finalizadoAt,
        iniciadoAt: execucoesSync.iniciadoAt,
      })
      .from(execucoesSync)
      .orderBy(desc(execucoesSync.iniciadoAt))
      .limit(1);
    if (syncRecente(ultimaExecucao ?? null, now)) pularSync = true;
  }
  if (!pularSync) {
    try {
      const sync = await syncPncp({ tipo: "CRON", ...syncOptionsAmbiente() });
      if (!sync.coberturaCompleta) {
        warning = `Varredura PNCP parcial (${sync.registrosRecebidos}/${sync.totalEsperado} registros). Boletim gerado com o que entrou; a próxima varredura retoma do checkpoint.`;
      }
    } catch (err) {
      warning = `Sync PNCP indisponível (${
        err instanceof Error ? err.message : "timeout"
      }). Gerando boletim com a base local.`;
    }
  }

  // 2. Candidatas: reais (PNCP), ainda não enviadas, prazo não vencido.
  const prevItems = await db
    .select({ licitacaoId: boletimItens.licitacaoId })
    .from(boletimItens)
    .innerJoin(boletins, eq(boletimItens.boletimId, boletins.id))
    .where(eq(boletins.organizationId, organizationId));

  const alreadySentIds = Array.from(
    new Set(prevItems.map((i) => i.licitacaoId)),
  );

  const conditions = [
    eq(licitacoes.origem, "PNCP"),
    or(
      isNull(licitacoes.dataEncerramentoProposta),
      gte(licitacoes.dataEncerramentoProposta, now),
    ),
  ];
  if (alreadySentIds.length > 0) {
    conditions.push(notInArray(licitacoes.id, alreadySentIds));
  }

  const candidates = await db
    .select()
    .from(licitacoes)
    .where(and(...conditions))
    .orderBy(desc(licitacoes.createdAt))
    .limit(2000);

  // 3. Triagem PrimeUp (+ regras de alerta, se houver).
  const [regrasAtivas, perfil, docRows] = await Promise.all([
    db
      .select()
      .from(alertasRegras)
      .where(
        and(
          eq(alertasRegras.organizationId, organizationId),
          eq(alertasRegras.ativo, true),
        ),
      ),
    getPerfilEmpresa(organizationId),
    db
      .select({ dataValidade: documentos.dataValidade })
      .from(documentos)
      .where(eq(documentos.organizationId, organizationId)),
  ]);

  let vencidos = 0;
  let criticos = 0;
  for (const d of docRows) {
    const st = calcularStatusDocumento(d.dataValidade, now);
    if (st.status === "VENCIDO") vencidos += 1;
    if (st.status === "CRITICO") criticos += 1;
  }

  const selected = selecionarParaBoletim({
    candidatos: candidates,
    regrasAtivas,
    scoreDe: (lic) =>
      calcularScoreGoNoGo(lic, perfil, { vencidos, criticos }, now).score,
    referencia: now,
  });

  const usedCanais = new Set<CanalNotificacao>(["IN_APP"]);
  for (const item of selected) {
    const regra = regrasAtivas.find((r) => r.id === item.regraAlertaId);
    if (regra) {
      for (const c of regra.canais) usedCanais.add(c as CanalNotificacao);
    }
  }

  // 4. Cria o registro de boletim + itens (com família e motivos).
  const [boletim] = await db
    .insert(boletins)
    .values({
      organizationId,
      dataReferencia,
      slot,
      totalNovas: selected.length,
      enviadoAt: selected.length > 0 ? now : null,
    })
    .returning();

  if (selected.length > 0) {
    for (const itemChunk of chunkArray(selected, IS_D1 ? 8 : selected.length)) {
      await db
        .insert(boletimItens)
        .values(
          itemChunk.map((s) => ({
          boletimId: boletim.id,
          licitacaoId: s.licitacao.id,
          regraAlertaId: s.regraAlertaId,
          familia: s.triagem.familia,
          motivos: [...s.triagem.motivos, ...s.triagem.alertas],
          relevancia: s.triagem.relevancia,
            lido: false,
            descartado: false,
          })),
        )
        .onConflictDoNothing();
    }

    const slotLabel = slot === "MANUAL" ? "Manual" : slot.toLowerCase();
    await dispatchNotification(
      {
        organizationId,
        tipo: "NOVA_LICITACAO",
        titulo: `Boletim ${slotLabel} (${dataReferencia}): ${selected.length} nova(s)`,
        mensagem: `Foram selecionadas ${selected.length} licitações novas na triagem PrimeUp. Clique para revisar na sua caixa de entrada.`,
        linkInterno: `/boletim/${boletim.id}`,
        chaveDedup: `boletim:${boletim.id}`,
      },
      Array.from(usedCanais),
    );
  }

  if (regrasAtivas.length > 0 && selected.length > 0) {
    const matchedRegraIds = Array.from(
      new Set(
        selected
          .map((s) => s.regraAlertaId)
          .filter((id): id is string => Boolean(id)),
      ),
    );
    if (matchedRegraIds.length > 0) {
      await db
        .update(alertasRegras)
        .set({ ultimoDisparoAt: now, updatedAt: now })
        .where(inArray(alertasRegras.id, matchedRegraIds));
    }
  }

  return { boletim, warning };
}
