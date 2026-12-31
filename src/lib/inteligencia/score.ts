import type { PerfilEmpresa } from "@/db/schema";
import { triarLicitacao } from "./triagem";

export interface ScoreBreakdownItem {
  criterio: string;
  pontos: number;
  maxPontos: number;
  detalhe: string;
  tipo: "positivo" | "neutro" | "negativo";
}

export interface ScoreGoNoGoResult {
  score: number;
  veredito: "GO" | "AVALIAR" | "NO_GO";
  label: string;
  badgeClass: string;
  temAlertaCertidao: boolean;
  alertaCertidaoTexto: string | null;
  breakdown: ScoreBreakdownItem[];
}

export interface LicitacaoParaScore {
  objeto: string;
  razaoSocialOrgao: string;
  uf: string;
  modalidade: string;
  valorEstimado: string | number | null;
  dataAberturaProposta: Date | string | null;
  dataEncerramentoProposta: Date | string | null;
  status?: string | null;
  origem?: string | null;
}

export interface SaudeCofre {
  vencidos: number;
  criticos: number;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesTerm(normalizedText: string, rawTerm: string): boolean {
  const term = normalize(rawTerm.trim());
  if (!term) return false;

  // Para siglas e termos curtos (até 4 caracteres alfanuméricos), exige palavra inteira,
  // evitando falsos positivos como "iac" em "cardíaco" ou "rasp" em "raspagem".
  if (term.length <= 4 && /^[a-z0-9]+$/.test(term)) {
    const regex = new RegExp(`(^|[^a-z0-9])${escapeRegExp(term)}($|[^a-z0-9])`);
    return regex.test(normalizedText);
  }

  return normalizedText.includes(term);
}

/**
 * Score Go/No-Go determinístico (0 a 100, zero custo de API).
 * Cruza licitação + perfil_empresa + saúde do Cofre de Documentos:
 * - Palavras de atuação (+35 pts) e exclusão (-40 pts)
 * - UF atendida / mesma UF base (+20 pts)
 * - Faixa de valor compatível (+20 pts)
 * - Prazo hábil até abertura (> 5d = +15; 2..5d = +8; < 2d = 0)
 * - Saúde das certidões no Cofre (+10 pts se nenhuma vencida; alerta visual se vencida/crítica)
 */
export function calcularScoreGoNoGo(
  licitacao: LicitacaoParaScore,
  perfil: Pick<
    PerfilEmpresa,
    | "ufBase"
    | "palavrasAtuacao"
    | "palavrasExclusao"
    | "ufsAtendidas"
    | "valorMinimo"
    | "valorMaximo"
  > | null,
  saudeCofre: SaudeCofre,
  referencia: Date = new Date(),
): ScoreGoNoGoResult {
  const breakdown: ScoreBreakdownItem[] = [];
  let total = 0;

  const texto = normalize(`${licitacao.objeto} ${licitacao.razaoSocialOrgao}`);

  // 1. Palavras-chave (+35 / -40)
  const palavrasAtuacao = (perfil?.palavrasAtuacao ?? [])
    .map((p) => p.trim())
    .filter(Boolean);
  const palavrasExclusao = (perfil?.palavrasExclusao ?? [])
    .map((p) => p.trim())
    .filter(Boolean);

  if (palavrasAtuacao.length === 0) {
    total += 18;
    breakdown.push({
      criterio: "Palavras de atuação",
      pontos: 18,
      maxPontos: 35,
      detalhe: "Configure palavras de atuação no Perfil da Empresa",
      tipo: "neutro",
    });
  } else {
    const matched = palavrasAtuacao.filter((p) => matchesTerm(texto, p));
    if (matched.length > 0) {
      const ratio = Math.min(1, 0.6 + matched.length * 0.2);
      const pts = Math.round(35 * ratio);
      total += pts;
      breakdown.push({
        criterio: "Palavras de atuação",
        pontos: pts,
        maxPontos: 35,
        detalhe: `Aderente a: ${matched.slice(0, 4).join(", ")}`,
        tipo: "positivo",
      });
    } else {
      breakdown.push({
        criterio: "Palavras de atuação",
        pontos: 0,
        maxPontos: 35,
        detalhe: "Nenhuma palavra de atuação encontrada no objeto",
        tipo: "negativo",
      });
    }
  }

  const excludedMatched = palavrasExclusao.filter((p) => matchesTerm(texto, p));
  if (excludedMatched.length > 0) {
    total -= 40;
    breakdown.push({
      criterio: "Termos de exclusão",
      pontos: -40,
      maxPontos: 0,
      detalhe: `Contém termo evitado: ${excludedMatched.slice(0, 3).join(", ")}`,
      tipo: "negativo",
    });
  }

  // 2. UF atendida / base (+20)
  const ufLic = licitacao.uf.trim().toUpperCase();
  const ufsAtendidas = (perfil?.ufsAtendidas ?? []).map((u) =>
    u.trim().toUpperCase(),
  );
  const ufBase = perfil?.ufBase?.trim().toUpperCase();

  if (!perfil || (ufsAtendidas.length === 0 && !ufBase)) {
    total += 10;
    breakdown.push({
      criterio: "Cobertura geográfica (UF)",
      pontos: 10,
      maxPontos: 20,
      detalhe: "Sem UFs definidas no perfil",
      tipo: "neutro",
    });
  } else if (ufLic === ufBase || ufsAtendidas.includes(ufLic)) {
    total += 20;
    breakdown.push({
      criterio: "Cobertura geográfica (UF)",
      pontos: 20,
      maxPontos: 20,
      detalhe:
        ufLic === ufBase
          ? `Mesma UF base (${ufLic})`
          : `UF ${ufLic} está nas atendidas`,
      tipo: "positivo",
    });
  } else {
    breakdown.push({
      criterio: "Cobertura geográfica (UF)",
      pontos: 0,
      maxPontos: 20,
      detalhe: `UF ${ufLic} fora da área de atuação`,
      tipo: "negativo",
    });
  }

  // 3. Faixa de valor (+20)
  const valorNum =
    licitacao.valorEstimado !== null &&
    licitacao.valorEstimado !== undefined &&
    licitacao.valorEstimado !== ""
      ? Number(licitacao.valorEstimado)
      : null;
  const vMin =
    perfil?.valorMinimo !== null &&
    perfil?.valorMinimo !== undefined &&
    perfil?.valorMinimo !== ""
      ? Number(perfil.valorMinimo)
      : null;
  const vMax =
    perfil?.valorMaximo !== null &&
    perfil?.valorMaximo !== undefined &&
    perfil?.valorMaximo !== ""
      ? Number(perfil.valorMaximo)
      : null;

  if (vMin === null && vMax === null) {
    total += 12;
    breakdown.push({
      criterio: "Faixa de valor",
      pontos: 12,
      maxPontos: 20,
      detalhe: "Faixa de valor não configurada no perfil",
      tipo: "neutro",
    });
  } else if (valorNum === null || !Number.isFinite(valorNum)) {
    total += 10;
    breakdown.push({
      criterio: "Faixa de valor",
      pontos: 10,
      maxPontos: 20,
      detalhe: "Valor estimado sigiloso ou não informado",
      tipo: "neutro",
    });
  } else {
    const okMin = vMin === null || valorNum >= vMin;
    const okMax = vMax === null || valorNum <= vMax;
    if (okMin && okMax) {
      total += 20;
      breakdown.push({
        criterio: "Faixa de valor",
        pontos: 20,
        maxPontos: 20,
        detalhe: "Dentro da faixa ideal da empresa",
        tipo: "positivo",
      });
    } else {
      breakdown.push({
        criterio: "Faixa de valor",
        pontos: 0,
        maxPontos: 20,
        detalhe: !okMin
          ? "Abaixo do valor mínimo desejado"
          : "Acima do valor máximo configurado",
        tipo: "negativo",
      });
    }
  }

  // 4. Prazo hábil até abertura (+15)
  const targetDateRaw =
    licitacao.dataAberturaProposta ?? licitacao.dataEncerramentoProposta;
  if (!targetDateRaw) {
    total += 7;
    breakdown.push({
      criterio: "Prazo hábil",
      pontos: 7,
      maxPontos: 15,
      detalhe: "Data de abertura não informada",
      tipo: "neutro",
    });
  } else {
    const targetDate =
      targetDateRaw instanceof Date ? targetDateRaw : new Date(targetDateRaw);
    const diffDays =
      (targetDate.getTime() - referencia.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays > 5) {
      total += 15;
      breakdown.push({
        criterio: "Prazo hábil",
        pontos: 15,
        maxPontos: 15,
        detalhe: `${Math.floor(diffDays)} dias até a abertura`,
        tipo: "positivo",
      });
    } else if (diffDays >= 2) {
      total += 8;
      breakdown.push({
        criterio: "Prazo hábil",
        pontos: 8,
        maxPontos: 15,
        detalhe: `Prazo apertado (${Math.floor(diffDays)} dias)`,
        tipo: "neutro",
      });
    } else {
      breakdown.push({
        criterio: "Prazo hábil",
        pontos: 0,
        maxPontos: 15,
        detalhe:
          diffDays <= 0 ? "Prazo encerrado" : "Menos de 2 dias para preparar",
        tipo: "negativo",
      });
    }
  }

  // 5. Saúde das certidões no Cofre (+10)
  const temAlertaCertidao = saudeCofre.vencidos > 0 || saudeCofre.criticos > 0;
  let alertaCertidaoTexto: string | null = null;
  if (saudeCofre.vencidos === 0) {
    total += 10;
    if (saudeCofre.criticos > 0) {
      alertaCertidaoTexto = `${saudeCofre.criticos} certidão(ões) vencendo em ≤ 7 dias`;
      breakdown.push({
        criterio: "Saúde do Cofre",
        pontos: 10,
        maxPontos: 10,
        detalhe: `Nenhuma vencida, mas atenção: ${alertaCertidaoTexto}`,
        tipo: "neutro",
      });
    } else {
      breakdown.push({
        criterio: "Saúde do Cofre",
        pontos: 10,
        maxPontos: 10,
        detalhe: "Todas as certidões em dia",
        tipo: "positivo",
      });
    }
  } else {
    alertaCertidaoTexto = `${saudeCofre.vencidos} certidão(ões) vencida(s)${
      saudeCofre.criticos > 0
        ? ` e ${saudeCofre.criticos} crítica(s)`
        : ""
    }`;
    breakdown.push({
      criterio: "Saúde do Cofre",
      pontos: 0,
      maxPontos: 10,
      detalhe: alertaCertidaoTexto,
      tipo: "negativo",
    });
  }

  // 6. Triagem PrimeUp: exclusão dura derruba o score; família prioritária soma.
  const triagem = triarLicitacao(licitacao, referencia);
  if (!triagem.aprovada) {
    breakdown.push({
      criterio: "Triagem PrimeUp",
      pontos: 0,
      maxPontos: 0,
      detalhe: triagem.motivoDescarte ?? "Fora das regras da PrimeUp",
      tipo: "negativo",
    });
    total = Math.min(total, 15);
  } else {
    const bonus =
      triagem.familia === "RASP" || triagem.familia === "ATLASSIAN"
        ? 15
        : triagem.familia === "IBM" || triagem.familia === "APPSEC"
          ? 10
          : 5;
    total += bonus;
    breakdown.push({
      criterio: "Triagem PrimeUp",
      pontos: bonus,
      maxPontos: 15,
      detalhe: [...triagem.motivos, ...triagem.alertas].join(" · "),
      tipo: "positivo",
    });
  }

  const score = Math.max(0, Math.min(100, Math.round(total)));

  if (score >= 70) {
    return {
      score,
      veredito: "GO",
      label: "Go",
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
      temAlertaCertidao,
      alertaCertidaoTexto,
      breakdown,
    };
  }

  if (score >= 45) {
    return {
      score,
      veredito: "AVALIAR",
      label: "Avaliar",
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
      temAlertaCertidao,
      alertaCertidaoTexto,
      breakdown,
    };
  }

  return {
    score,
    veredito: "NO_GO",
    label: "No-Go",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
    temAlertaCertidao,
    alertaCertidaoTexto,
    breakdown,
  };
}
