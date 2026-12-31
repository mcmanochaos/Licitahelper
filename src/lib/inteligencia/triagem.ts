/**
 * Triagem PrimeUp — regras reais de seleção de oportunidades.
 *
 * Determinística e explicável: cada licitação recebe uma família (quando
 * entra), os motivos de entrada e, quando descartada, o motivo do descarte.
 * É a mesma régua usada no boletim, no monitoramento e no score Go/No-Go.
 *
 * Regras (definidas pelo Marcio):
 * - Prioridade: RASP e Atlassian/Jira/Confluence.
 * - Atlassian abaixo de R$ 500 mil é ignorado sem alerta; sem valor
 *   divulgado, alerta sinalizando a ausência.
 * - IBM só Guardium, Watson, Watsonx e Rational.
 * - Fora: conta vinculada, helpdesk/suporte ao usuário, SOC/MSS,
 *   ME/EPP exclusiva, GitLab isolado (só via plugin do Jira), Snyk, Elastic,
 *   Tenable, Varonis, LambdaTest, HashiCorp Vault, Dynatrace (por ora),
 *   Bitbucket, Sourcetree, Statuspage, exigência de ISO 27001 e hardware.
 * - Serviços contam: DevOps, AppSec, QAOps/testes, Agility/Engenharia de
 *   Software, SecOps, consultoria, alocação, fábrica de software/testes,
 *   SAST/DAST/SCA, DevSecOps, ITSM/ESM.
 */

export type FamiliaTriagem =
  | "RASP"
  | "ATLASSIAN"
  | "IBM"
  | "APPSEC"
  | "SERVICOS_TI";

export interface LicitacaoParaTriagem {
  objeto: string;
  razaoSocialOrgao?: string | null;
  valorEstimado?: string | number | null;
  dataEncerramentoProposta?: Date | string | null;
  status?: string | null;
  origem?: string | null;
}

export interface ResultadoTriagem {
  /** true quando a licitação pode entrar no boletim/alerta. */
  aprovada: boolean;
  familia: FamiliaTriagem | null;
  /** 0-100: ordena o boletim (prioridade primeiro). */
  relevancia: number;
  /** Por que entrou (vazio quando descartada). */
  motivos: string[];
  /** Por que foi descartada (null quando aprovada). */
  motivoDescarte: string | null;
  /** Avisos que não descartam, mas precisam aparecer (ex.: valor ausente). */
  alertas: string[];
}

export const PISO_ATLASSIAN_BRL = 500_000;

export function normalizeTexto(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Termo curto (sigla) exige palavra inteira; frase casa como trecho. */
export function contemTermo(textoNormalizado: string, termo: string): boolean {
  const t = normalizeTexto(termo.trim());
  if (!t) return false;
  if (/^[a-z0-9]{1,4}$/.test(t)) {
    return new RegExp(`(^|[^a-z0-9])${escapeRegExp(t)}($|[^a-z0-9])`).test(
      textoNormalizado,
    );
  }
  return textoNormalizado.includes(t);
}

function primeiroTermo(
  texto: string,
  termos: readonly string[],
): string | null {
  for (const termo of termos) {
    if (contemTermo(texto, termo)) return termo;
  }
  return null;
}

const TERMOS_RASP = [
  "rasp",
  "runtime application self-protection",
  "runtime application self protection",
  "autoprotecao em tempo de execucao",
] as const;

const TERMOS_ATLASSIAN = ["atlassian", "jira", "confluence"] as const;

const TERMOS_IBM_PERMITIDOS = [
  "guardium",
  "watsonx",
  "watson",
  "rational",
] as const;

const TERMOS_APPSEC = [
  "appsec",
  "devsecops",
  "sast",
  "dast",
  "checkmarx",
  "appscan",
  "sonarqube",
  "secureflag",
  "appdome",
  "seguranca de aplicacoes",
  "seguranca da aplicacao",
  "analise estatica de codigo",
  "analise dinamica de aplicacao",
  "teste de seguranca de aplicacao",
  "testes de seguranca de aplicacoes",
] as const;

/** Siglas de serviço que, sozinhas, já indicam escopo PrimeUp. */
const TERMOS_SERVICO_FORTES = [
  "devops",
  "qaops",
  "qaoops",
  "secops",
  "itsm",
  "fabrica de software",
  "fabrica de testes",
  "engenharia de software",
  "qualidade de software",
  "testes de software",
  "automacao de testes",
  "desenvolvimento e manutencao de sistemas",
  "desenvolvimento de sistemas",
  "sustentacao de sistemas",
  "manutencao de sistemas de informacao",
  "manutencao de sistemas de software",
  "alocacao de profissionais de ti",
  "alocacao de profissionais de tecnologia",
] as const;

/**
 * Combinações: palavra de serviço genérica só entra com contexto de TI
 * forte. "Consultoria + desenvolvimento/sistemas/testes" sozinho é ruído
 * (consultoria tributária, administrativa, coaching, radiodifusão...),
 * como a varredura real de 31/12/2026 mostrou.
 */
const SERVICO_GENERICO = [
  "consultoria",
  "servicos tecnicos especializados",
  "servicos especializados",
  "agilidade",
  "agile",
  "alocacao",
  "terceirizacao",
] as const;

const CONTEXTO_TI = [
  "tecnologia da informacao",
  "engenharia de software",
  "devops",
  "appsec",
  "aplicacoes",
] as const;

/** "Manutenção de sistemas" só é TI com contexto (senão é ar-condicionado). */
const CONTEXTO_MANUTENCAO = ["software", "tecnologia", "informacao"] as const;

interface Exclusao {
  motivo: string;
  termos: readonly string[];
}

const EXCLUSOES_DURAS: Exclusao[] = [
  {
    motivo: "Conta vinculada (PrimeUp não participa)",
    termos: ["conta vinculada", "conta-deposito vinculada", "conta deposito vinculada"],
  },
  {
    motivo: "Helpdesk/suporte ao usuário (fora do escopo)",
    termos: [
      "helpdesk",
      "help desk",
      "suporte ao usuario",
      "suporte aos usuarios",
      "suporte tecnico ao usuario",
      "atendimento ao usuario",
      "atendimento aos usuarios",
    ],
  },
  {
    motivo: "SOC/MSS (PrimeUp não faz SOC)",
    termos: [
      "soc",
      "security operations center",
      "centro de operacoes de seguranca",
      "centro de operacao de seguranca",
      "mss",
      "managed security services",
      "servicos gerenciados de seguranca",
    ],
  },
  {
    motivo: "Produto fora do portfólio (Snyk/Elastic/Tenable/Varonis/LambdaTest/HashiCorp Vault/Dynatrace/Bitbucket/Sourcetree/Statuspage)",
    termos: [
      "snyk",
      "elasticsearch",
      "elastic search",
      "tenable",
      "varonis",
      "lambdatest",
      "hashicorp",
      "dynatrace",
      "bitbucket",
      "sourcetree",
      "statuspage",
    ],
  },
  {
    motivo: "Assinatura de pesquisa/aconselhamento (não é serviço entregável pela PrimeUp)",
    termos: ["pesquisa e aconselhamento imparcial"],
  },
  {
    motivo: "Menciona ISO 27001 (PrimeUp não tem a certificação)",
    termos: ["iso 27001", "iso/iec 27001", "iso27001"],
  },
];

const TERMOS_HARDWARE = [
  "notebook",
  "notebooks",
  "desktop",
  "desktops",
  "microcomputador",
  "microcomputadores",
  "monitor",
  "monitores",
  "impressora",
  "impressoras",
  "perifericos",
  "equipamentos de informatica",
  "estacoes de trabalho",
  "workstation",
  "nobreak",
] as const;

const STATUS_MORTOS = [
  "suspens",
  "anulad",
  "revogad",
  "cancelad",
  "encerrad",
  "homologad",
  "fracassad",
  "desert",
] as const;

function ehMeEppExclusiva(texto: string): boolean {
  // "exclusiva para microempresas", "participação exclusiva de ME/EPP" etc.
  // Cota reservada (parcial) não descarta: a PrimeUp disputa a ampla.
  const janela =
    /exclusiv[oa]s?\b[^.]{0,60}\b(microempresa|micro empresa|empresa de pequeno porte|empresas de pequeno porte|me\/epp|me e epp|epp)\b/;
  const janelaInvertida =
    /\b(microempresa|micro empresa|empresa de pequeno porte|empresas de pequeno porte|me\/epp)\b[^.]{0,60}\bexclusiv[oa]s?\b/;
  return janela.test(texto) || janelaInvertida.test(texto);
}

function valorNumero(
  valor: string | number | null | undefined,
): number | null {
  if (valor === null || valor === undefined || valor === "") return null;
  const n = Number(valor);
  // Valor zero no PNCP é "não informado", não licitação gratuita.
  return Number.isFinite(n) && n > 0 ? n : null;
}

function descartada(motivo: string): ResultadoTriagem {
  return {
    aprovada: false,
    familia: null,
    relevancia: 0,
    motivos: [],
    motivoDescarte: motivo,
    alertas: [],
  };
}

export function triarLicitacao(
  lic: LicitacaoParaTriagem,
  referencia: Date = new Date(),
): ResultadoTriagem {
  if (lic.origem && lic.origem !== "PNCP") {
    return descartada("Registro de exemplo (seed), não é licitação real");
  }

  // Só o objeto decide: nome do órgão ("Instituto Federal de... Tecnologia")
  // não pode disparar família nem exclusão.
  const texto = normalizeTexto(lic.objeto);
  const status = normalizeTexto(lic.status ?? "");

  if (STATUS_MORTOS.some((s) => status.includes(s))) {
    return descartada(`Status no PNCP não está aberto: ${lic.status}`);
  }

  if (lic.dataEncerramentoProposta) {
    const fim =
      lic.dataEncerramentoProposta instanceof Date
        ? lic.dataEncerramentoProposta
        : new Date(lic.dataEncerramentoProposta);
    if (!Number.isNaN(fim.getTime()) && fim.getTime() < referencia.getTime()) {
      return descartada("Prazo de proposta já encerrado");
    }
  }

  for (const exclusao of EXCLUSOES_DURAS) {
    const termo = primeiroTermo(texto, exclusao.termos);
    if (termo) {
      return descartada(`${exclusao.motivo} — termo: "${termo}"`);
    }
  }

  if (ehMeEppExclusiva(texto)) {
    return descartada(
      "Exclusiva para ME/EPP (PrimeUp não é ME/EPP)",
    );
  }

  const termoRasp = primeiroTermo(texto, TERMOS_RASP);
  const termoAtlassian = primeiroTermo(texto, TERMOS_ATLASSIAN);
  const termoIbm = primeiroTermo(texto, TERMOS_IBM_PERMITIDOS);
  const mencionaIbm = contemTermo(texto, "ibm");

  if (contemTermo(texto, "gitlab") && !termoAtlassian) {
    return descartada(
      "GitLab isolado (PrimeUp só vende via plugin do Jira)",
    );
  }

  if (mencionaIbm && !termoIbm && !termoRasp && !termoAtlassian) {
    return descartada(
      "IBM fora das frentes permitidas (só Guardium, Watson, Watsonx e Rational)",
    );
  }

  const motivos: string[] = [];
  const alertas: string[] = [];
  let familia: FamiliaTriagem | null = null;
  let relevancia = 0;

  if (termoRasp) {
    familia = "RASP";
    relevancia = 100;
    motivos.push(`Prioridade RASP — termo: "${termoRasp}"`);
  } else if (termoAtlassian) {
    familia = "ATLASSIAN";
    relevancia = 95;
    motivos.push(`Prioridade Atlassian — termo: "${termoAtlassian}"`);
    const valor = valorNumero(lic.valorEstimado);
    if (valor !== null && valor < PISO_ATLASSIAN_BRL) {
      return descartada(
        `Atlassian abaixo do piso de R$ 500 mil (valor estimado: R$ ${valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 })})`,
      );
    }
    if (valor === null) {
      alertas.push(
        "Valor estimado não divulgado — conferir se passa do piso de R$ 500 mil",
      );
    }
  } else if (termoIbm) {
    familia = "IBM";
    relevancia = 80;
    motivos.push(`IBM na frente permitida — termo: "${termoIbm}"`);
  } else {
    const termoAppsec = primeiroTermo(texto, TERMOS_APPSEC);
    // SCA só conta com contexto de segurança/software (sigla ambígua).
    const temSca =
      contemTermo(texto, "sca") &&
      (texto.includes("software") ||
        texto.includes("seguranca") ||
        texto.includes("aplicac"));
    if (termoAppsec || temSca) {
      familia = "APPSEC";
      relevancia = 75;
      motivos.push(
        `AppSec/DevSecOps — termo: "${termoAppsec ?? "sca"}"`,
      );
    } else {
      const termoServico =
        primeiroTermo(texto, TERMOS_SERVICO_FORTES) ??
        (contemTermo(texto, "manutencao de sistemas") &&
        primeiroTermo(texto, CONTEXTO_MANUTENCAO)
          ? "manutencao de sistemas"
          : null);
      if (termoServico) {
        familia = "SERVICOS_TI";
        relevancia = 65;
        motivos.push(`Serviços de TI em escopo — termo: "${termoServico}"`);
      } else {
        const generico = primeiroTermo(texto, SERVICO_GENERICO);
        const contexto = primeiroTermo(texto, CONTEXTO_TI);
        if (generico && contexto) {
          familia = "SERVICOS_TI";
          relevancia = 55;
          motivos.push(
            `Serviços de TI em escopo — "${generico}" + "${contexto}"`,
          );
        }
      }
    }
  }

  if (!familia) {
    const termoHardware = primeiroTermo(texto, TERMOS_HARDWARE);
    if (termoHardware) {
      return descartada(
        `Hardware/periféricos (fora do escopo) — termo: "${termoHardware}"`,
      );
    }
    return descartada(
      "Objeto fora das famílias da PrimeUp (RASP, Atlassian, IBM permitido, AppSec, serviços de TI)",
    );
  }

  // Hardware junto de família fraca não vira oportunidade de licença/serviço.
  if (familia === "SERVICOS_TI") {
    const termoHardware = primeiroTermo(texto, TERMOS_HARDWARE);
    if (termoHardware && texto.includes("aquisicao")) {
      alertas.push(
        `Objeto mistura aquisição de hardware ("${termoHardware}") — conferir os itens antes de decidir`,
      );
    }
  }

  return {
    aprovada: true,
    familia,
    relevancia,
    motivos,
    motivoDescarte: null,
    alertas,
  };
}

/** Ordena aprovadas: relevância primeiro, prazo mais próximo depois. */
export function ordenarPorRelevanciaPrazo<
  T extends { triagem: ResultadoTriagem; dataEncerramentoProposta?: Date | string | null },
>(itens: T[]): T[] {
  return [...itens].sort((a, b) => {
    if (b.triagem.relevancia !== a.triagem.relevancia) {
      return b.triagem.relevancia - a.triagem.relevancia;
    }
    const ta = a.dataEncerramentoProposta
      ? new Date(a.dataEncerramentoProposta).getTime()
      : Number.POSITIVE_INFINITY;
    const tb = b.dataEncerramentoProposta
      ? new Date(b.dataEncerramentoProposta).getTime()
      : Number.POSITIVE_INFINITY;
    return ta - tb;
  });
}
