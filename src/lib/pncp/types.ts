import { z } from "zod";

export const pncpOrgaoEntidadeSchema = z.object({
  cnpj: z.string().optional().nullable(),
  razaoSocial: z.string().optional().nullable(),
});

export const pncpUnidadeOrgaoSchema = z.object({
  ufSigla: z.string().optional().nullable(),
  municipioNome: z.string().optional().nullable(),
  nomeUnidade: z.string().optional().nullable(),
});

export const pncpContratacaoSchema = z
  .object({
    numeroControlePNCP: z.string().min(1),
    orgaoEntidade: pncpOrgaoEntidadeSchema.optional().nullable(),
    unidadeOrgao: pncpUnidadeOrgaoSchema.optional().nullable(),
    anoCompra: z.number().int().optional().nullable(),
    sequencialCompra: z.number().int().optional().nullable(),
    numeroCompra: z.union([z.string(), z.number()]).optional().nullable(),
    modalidadeId: z.number().int().optional().nullable(),
    codigoModalidadeContratacao: z.number().int().optional().nullable(),
    modalidadeNome: z.string().optional().nullable(),
    modoDisputaNome: z.string().optional().nullable(),
    objetoCompra: z.string().optional().nullable(),
    valorTotalEstimado: z.number().optional().nullable(),
    dataPublicacaoPncp: z.string().optional().nullable(),
    dataAberturaProposta: z.string().optional().nullable(),
    dataEncerramentoProposta: z.string().optional().nullable(),
    situacaoCompraNome: z.string().optional().nullable(),
    linkSistemaOrigem: z.string().optional().nullable(),
    srp: z.boolean().optional().nullable(),
  })
  .passthrough();

export type PncpContratacao = z.infer<typeof pncpContratacaoSchema>;

export const pncpPropostaResponseSchema = z
  .object({
    data: z.array(z.unknown()).default([]),
    totalRegistros: z.number().int().optional().default(0),
    totalPaginas: z.number().int().optional().default(1),
    numeroPagina: z.number().int().optional(),
    pagina: z.number().int().optional(),
  })
  .passthrough();

export const pncpItemSchema = z
  .object({
    numeroItem: z.number().int(),
    descricao: z.string().optional().nullable(),
    quantidade: z.number().optional().nullable(),
    unidadeMedida: z.string().optional().nullable(),
    valorUnitarioEstimado: z.number().optional().nullable(),
    valorTotal: z.number().optional().nullable(),
  })
  .passthrough();

export type PncpItem = z.infer<typeof pncpItemSchema>;

export interface SyncPncpOptions {
  uf?: string;
  modalidades?: number[];
  /** Janela de publicação/atualização (YYYY-MM-DD). Sem janela, usa o
   * checkpoint da última varredura completa (com sobreposição de 2 dias)
   * ou os últimos `diasJanela` dias na primeira execução. */
  dataInicial?: string;
  dataFinal?: string;
  diasJanela?: number;
  tamanhoPagina?: number;
  /** Teto de segurança de páginas por modalidade/endpoint. Sem teto,
   * pagina até o fim. Se o teto cortar, a cobertura fica parcial. */
  maxPages?: number;
  withItems?: boolean;
  rateLimitMs?: number;
  /** Também varre /contratacoes/atualizacao (status de quem já saiu da
   * lista de propostas abertas). Padrão: true. */
  comAtualizacao?: boolean;
  tipo?: "MANUAL" | "CRON";
  /** Grava a execução em execucoes_sync. Padrão: true. */
  registrarExecucao?: boolean;
  /** Injeção para testes (fixtures), sem rede. */
  fetchJson?: <T>(url: string) => Promise<T | null>;
  /** Relógio injetável para testes. */
  agora?: Date;
}

export interface CoberturaModalidade {
  codigoModalidade: number;
  endpoint: "publicacao" | "atualizacao";
  janelaInicio: string;
  janelaFim: string;
  paginasLidas: number;
  totalEsperado: number;
  totalRecebido: number;
  completa: boolean;
  erro: string | null;
}

export interface LicitacaoAlteracao {
  licitacaoId: string;
  numeroControlePNCP: string;
  razaoSocialOrgao: string;
  camposAlterados: string[];
}

export interface SyncPncpSummary {
  execucaoId: string | null;
  janelaInicio: string;
  janelaFim: string;
  modalidadesProcessadas: number[];
  paginasLidas: number;
  registrosRecebidos: number;
  registrosSalvos: number;
  registrosInvalidos: number;
  novasLicitacoes: number;
  licitacoesAtualizadas: number;
  novasIds: string[];
  alteracoes: LicitacaoAlteracao[];
  itensSincronizados: number;
  totalEsperado: number;
  coberturaCompleta: boolean;
  cobertura: CoberturaModalidade[];
  erros: { contexto: string; mensagem: string }[];
  duracaoMs: number;
}
