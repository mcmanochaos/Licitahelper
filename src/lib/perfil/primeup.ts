import { UFS_BRASIL } from "@/lib/constants/pncp";

/**
 * Perfil padrão da PrimeUp, criado automaticamente na primeira leitura
 * quando ainda não existe perfil salvo. É o ponto de partida real do
 * Marcio — editável depois na tela de Configurações > Perfil da Empresa.
 * As regras duras de triagem vivem em src/lib/inteligencia/triagem.ts;
 * aqui ficam as palavras que alimentam score, busca e alertas.
 */
export const PERFIL_PRIMEUP_PADRAO = {
  razaoSocial: "PrimeUp",
  cnpj: "",
  ufBase: "SP",
  municipioBase: "",
  palavrasAtuacao: [
    "rasp",
    "runtime application self-protection",
    "atlassian",
    "jira",
    "confluence",
    "guardium",
    "watsonx",
    "watson",
    "rational",
    "appsec",
    "devsecops",
    "devops",
    "sast",
    "dast",
    "checkmarx",
    "appscan",
    "sonarqube",
    "secureflag",
    "appdome",
    "qaops",
    "secops",
    "itsm",
    "fabrica de software",
    "fabrica de testes",
    "engenharia de software",
    "qualidade de software",
    "testes de software",
    "desenvolvimento de sistemas",
    "sustentacao de sistemas",
  ],
  palavrasExclusao: [
    "conta vinculada",
    "helpdesk",
    "suporte ao usuario",
    "soc",
    "snyk",
    "elasticsearch",
    "tenable",
    "varonis",
    "lambdatest",
    "hashicorp",
    "dynatrace",
    "bitbucket",
    "sourcetree",
    "statuspage",
    "iso 27001",
  ],
  // A varredura é Brasil inteiro (RASP/Atlassian não têm recorte de UF).
  ufsAtendidas: [...UFS_BRASIL],
  modalidadesPreferidas: [
    "Pregão - Eletrônico",
    "Concorrência - Eletrônica",
    "Dispensa de Licitação",
    "Inexigibilidade",
    "Diálogo Competitivo",
  ],
  // Sem faixa global: o piso de R$ 500 mil vale só para Atlassian e é
  // aplicado na triagem, não como valor mínimo do perfil.
  valorMinimo: null,
  valorMaximo: null,
  resumoCapacidade:
    "PrimeUp — Software Economics, AppSec/DevSecOps e Atlassian Gold Solution Partner. Prioridades: RASP e Atlassian/Jira/Confluence. IBM só Guardium, Watson, Watsonx e Rational. Não faz conta vinculada, helpdesk, SOC/MSS, nem licitação exclusiva ME/EPP. Sem ISO 27001.",
} as const;
