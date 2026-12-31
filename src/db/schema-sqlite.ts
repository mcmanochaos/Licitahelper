import {
  sqliteTable,
  text,
  integer,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { DEFAULT_ORGANIZATION_ID } from "@/lib/tenant";
import type {
  AnaliseFonte,
  AnaliseVeredito,
  ArmadilhaRiscoIA,
  BoletimSlot,
  CanalNotificacao,
  ChatPortal,
  ChatRemetente,
  DetalheModalidadeSync,
  DocumentoCategoria,
  ExigenciaHabilitacao,
  ItemExtraidoIA,
  NotificacaoTipo,
  OportunidadeDocumentoStatus,
  OportunidadeEventoTipo,
  OportunidadePrioridade,
  OportunidadeStatus,
  PrazoCriticoIA,
} from "./schema-pg";

/**
 * Schema SQLite (Cloudflare D1) espelhando schema-pg.ts.
 * Convenções (compatíveis com o D1 já existente em produção):
 * - uuid -> text com randomUUID na aplicação
 * - numeric -> text (string decimal, como no Postgres)
 * - timestamp -> integer epoch em milissegundos (mode timestamp_ms)
 * - boolean -> integer 0/1 (mode boolean)
 * - text[]/jsonb -> text JSON (mode json)
 * - enum -> text tipado
 */

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const ts = (name: string) => integer(name, { mode: "timestamp_ms" });
const tsNow = (name: string) =>
  integer(name, { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date());
const bool = (name: string) => integer(name, { mode: "boolean" });
const jsonArr = <T>(name: string) =>
  text(name, { mode: "json" }).$type<T[]>().notNull().default([]);
const org = () =>
  text("organization_id").notNull().default(DEFAULT_ORGANIZATION_ID);

export const licitacoes = sqliteTable(
  "licitacoes",
  {
    id: id(),
    numeroControlePNCP: text("numero_controle_pncp").notNull(),
    cnpjOrgao: text("cnpj_orgao").notNull(),
    razaoSocialOrgao: text("razao_social_orgao").notNull(),
    uf: text("uf").notNull(),
    municipio: text("municipio"),
    modalidade: text("modalidade").notNull(),
    codigoModalidade: integer("codigo_modalidade"),
    objeto: text("objeto").notNull(),
    valorEstimado: text("valor_estimado"),
    dataPublicacao: ts("data_publicacao"),
    dataAberturaProposta: ts("data_abertura_proposta"),
    dataEncerramentoProposta: ts("data_encerramento_proposta"),
    status: text("status").notNull(),
    urlEdital: text("url_edital"),
    origem: text("origem").notNull().default("PNCP"),
    anoCompra: integer("ano_compra"),
    sequencialCompra: integer("sequencial_compra"),
    numeroCompra: text("numero_compra"),
    modoDisputa: text("modo_disputa"),
    srp: bool("srp"),
    itensSincronizadosEm: ts("itens_sincronizados_em"),
    ultimaVezVistoEm: ts("ultima_vez_visto_em"),
    createdAt: tsNow("created_at"),
    updatedAt: tsNow("updated_at"),
  },
  (table) => [
    uniqueIndex("licitacoes_numero_controle_pncp_uidx").on(
      table.numeroControlePNCP,
    ),
    index("licitacoes_uf_idx").on(table.uf),
    index("licitacoes_modalidade_idx").on(table.modalidade),
    index("licitacoes_data_abertura_idx").on(table.dataAberturaProposta),
    index("licitacoes_data_encerramento_idx").on(
      table.dataEncerramentoProposta,
    ),
    index("licitacoes_valor_estimado_idx").on(table.valorEstimado),
    index("licitacoes_status_idx").on(table.status),
  ],
);

export const itensLicitacao = sqliteTable(
  "itens_licitacao",
  {
    id: id(),
    licitacaoId: text("licitacao_id")
      .notNull()
      .references(() => licitacoes.id, { onDelete: "cascade" }),
    numeroItem: integer("numero_item").notNull(),
    descricao: text("descricao").notNull(),
    quantidade: text("quantidade"),
    unidade: text("unidade"),
    valorUnitarioEstimado: text("valor_unitario_estimado"),
    valorTotal: text("valor_total"),
  },
  (table) => [
    uniqueIndex("itens_licitacao_licitacao_numero_uidx").on(
      table.licitacaoId,
      table.numeroItem,
    ),
    index("itens_licitacao_licitacao_idx").on(table.licitacaoId),
  ],
);

export const filtrosSalvos = sqliteTable(
  "filtros_salvos",
  {
    id: id(),
    organizationId: org(),
    nome: text("nome").notNull(),
    palavrasInclusao: jsonArr<string>("palavras_inclusao"),
    palavrasExclusao: jsonArr<string>("palavras_exclusao"),
    ufs: jsonArr<string>("ufs"),
    modalidades: jsonArr<string>("modalidades"),
    valorMin: text("valor_min"),
    valorMax: text("valor_max"),
    createdAt: tsNow("created_at"),
    updatedAt: tsNow("updated_at"),
  },
  (table) => [index("filtros_salvos_org_idx").on(table.organizationId)],
);

export const oportunidades = sqliteTable(
  "oportunidades",
  {
    id: id(),
    organizationId: org(),
    licitacaoId: text("licitacao_id")
      .notNull()
      .references(() => licitacoes.id, { onDelete: "cascade" }),
    status: text("status").$type<OportunidadeStatus>().notNull().default("TRIAGEM"),
    favorito: bool("favorito").notNull().default(false),
    prioridade: text("prioridade")
      .$type<OportunidadePrioridade>()
      .notNull()
      .default("MEDIA"),
    valorProposta: text("valor_proposta"),
    motivoPerda: text("motivo_perda"),
    responsavel: text("responsavel"),
    ordem: integer("ordem").notNull().default(0),
    createdAt: tsNow("created_at"),
    updatedAt: tsNow("updated_at"),
  },
  (table) => [
    uniqueIndex("oportunidades_org_licitacao_uidx").on(
      table.organizationId,
      table.licitacaoId,
    ),
    index("oportunidades_org_status_ordem_idx").on(
      table.organizationId,
      table.status,
      table.ordem,
    ),
    index("oportunidades_org_favorito_idx").on(
      table.organizationId,
      table.favorito,
    ),
  ],
);

export const oportunidadeNotas = sqliteTable(
  "oportunidade_notas",
  {
    id: id(),
    oportunidadeId: text("oportunidade_id")
      .notNull()
      .references(() => oportunidades.id, { onDelete: "cascade" }),
    autor: text("autor").notNull().default("Equipe"),
    conteudo: text("conteudo").notNull(),
    createdAt: tsNow("created_at"),
  },
  (table) => [
    index("oportunidade_notas_oportunidade_created_idx").on(
      table.oportunidadeId,
      table.createdAt,
    ),
  ],
);

export const oportunidadeEventos = sqliteTable(
  "oportunidade_eventos",
  {
    id: id(),
    oportunidadeId: text("oportunidade_id")
      .notNull()
      .references(() => oportunidades.id, { onDelete: "cascade" }),
    titulo: text("titulo").notNull(),
    tipo: text("tipo").$type<OportunidadeEventoTipo>().notNull().default("OUTRO"),
    dataHora: ts("data_hora").notNull(),
    concluido: bool("concluido").notNull().default(false),
    createdAt: tsNow("created_at"),
  },
  (table) => [
    index("oportunidade_eventos_oportunidade_data_idx").on(
      table.oportunidadeId,
      table.dataHora,
    ),
    index("oportunidade_eventos_data_idx").on(table.dataHora),
  ],
);

export const documentos = sqliteTable(
  "documentos",
  {
    id: id(),
    organizationId: org(),
    nome: text("nome").notNull(),
    categoria: text("categoria").$type<DocumentoCategoria>().notNull(),
    numeroDocumento: text("numero_documento"),
    orgaoEmissor: text("orgao_emissor"),
    dataEmissao: text("data_emissao"),
    dataValidade: text("data_validade"),
    arquivoUrl: text("arquivo_url").notNull(),
    mimeType: text("mime_type").notNull(),
    tamanhoBytes: integer("tamanho_bytes").notNull(),
    observacoes: text("observacoes"),
    createdAt: tsNow("created_at"),
    updatedAt: tsNow("updated_at"),
  },
  (table) => [
    index("documentos_org_categoria_idx").on(
      table.organizationId,
      table.categoria,
    ),
    index("documentos_org_validade_idx").on(
      table.organizationId,
      table.dataValidade,
    ),
  ],
);

export const oportunidadeDocumentos = sqliteTable(
  "oportunidade_documentos",
  {
    id: id(),
    oportunidadeId: text("oportunidade_id")
      .notNull()
      .references(() => oportunidades.id, { onDelete: "cascade" }),
    documentoId: text("documento_id").references(() => documentos.id, {
      onDelete: "set null",
    }),
    nomeExigido: text("nome_exigido").notNull(),
    obrigatorio: bool("obrigatorio").notNull().default(true),
    status: text("status")
      .$type<OportunidadeDocumentoStatus>()
      .notNull()
      .default("PENDENTE"),
    createdAt: tsNow("created_at"),
    updatedAt: tsNow("updated_at"),
  },
  (table) => [
    index("oportunidade_documentos_oportunidade_idx").on(table.oportunidadeId),
    index("oportunidade_documentos_documento_idx").on(table.documentoId),
  ],
);

export const perfilEmpresa = sqliteTable(
  "perfil_empresa",
  {
    id: id(),
    organizationId: org(),
    razaoSocial: text("razao_social").notNull().default(""),
    cnpj: text("cnpj").notNull().default(""),
    ufBase: text("uf_base").notNull().default("SP"),
    municipioBase: text("municipio_base").notNull().default(""),
    palavrasAtuacao: jsonArr<string>("palavras_atuacao"),
    palavrasExclusao: jsonArr<string>("palavras_exclusao"),
    ufsAtendidas: jsonArr<string>("ufs_atendidas"),
    modalidadesPreferidas: jsonArr<string>("modalidades_preferidas"),
    valorMinimo: text("valor_minimo"),
    valorMaximo: text("valor_maximo"),
    resumoCapacidade: text("resumo_capacidade"),
    updatedAt: tsNow("updated_at"),
  },
  (table) => [uniqueIndex("perfil_empresa_org_uidx").on(table.organizationId)],
);

export const analisesEdital = sqliteTable(
  "analises_edital",
  {
    id: id(),
    licitacaoId: text("licitacao_id")
      .notNull()
      .references(() => licitacoes.id, { onDelete: "cascade" }),
    fonte: text("fonte").$type<AnaliseFonte>().notNull().default("OBJETO_PNCP"),
    arquivoNome: text("arquivo_nome"),
    resumoExecutivo: text("resumo_executivo").notNull(),
    veredito: text("veredito").$type<AnaliseVeredito>().notNull().default("AVALIAR"),
    scoreIA: integer("score_ia").notNull().default(50),
    justificativaScore: text("justificativa_score").notNull().default(""),
    exigenciasHabilitacao: jsonArr<ExigenciaHabilitacao>(
      "exigencias_habilitacao",
    ),
    prazosCriticos: jsonArr<PrazoCriticoIA>("prazos_criticos"),
    armadilhasRiscos: jsonArr<ArmadilhaRiscoIA>("armadilhas_riscos"),
    itensExtraidos: jsonArr<ItemExtraidoIA>("itens_extraidos"),
    createdAt: tsNow("created_at"),
  },
  (table) => [
    index("analises_edital_licitacao_created_idx").on(
      table.licitacaoId,
      table.createdAt,
    ),
  ],
);

export const alertasRegras = sqliteTable(
  "alertas_regras",
  {
    id: id(),
    organizationId: org(),
    nome: text("nome").notNull(),
    ativo: bool("ativo").notNull().default(true),
    palavrasInclusao: jsonArr<string>("palavras_inclusao"),
    palavrasExclusao: jsonArr<string>("palavras_exclusao"),
    ufs: jsonArr<string>("ufs"),
    modalidades: jsonArr<string>("modalidades"),
    valorMin: text("valor_min"),
    valorMax: text("valor_max"),
    scoreMinimo: integer("score_minimo"),
    canais: text("canais", { mode: "json" })
      .$type<CanalNotificacao[]>()
      .notNull()
      .default(["IN_APP"]),
    ultimoDisparoAt: ts("ultimo_disparo_at"),
    createdAt: tsNow("created_at"),
    updatedAt: tsNow("updated_at"),
  },
  (table) => [
    index("alertas_regras_org_ativo_idx").on(table.organizationId, table.ativo),
  ],
);

export const notificacoes = sqliteTable(
  "notificacoes",
  {
    id: id(),
    organizationId: org(),
    tipo: text("tipo").$type<NotificacaoTipo>().notNull(),
    titulo: text("titulo").notNull(),
    mensagem: text("mensagem").notNull(),
    linkInterno: text("link_interno"),
    licitacaoId: text("licitacao_id").references(() => licitacoes.id, {
      onDelete: "set null",
    }),
    lida: bool("lida").notNull().default(false),
    chaveDedup: text("chave_dedup").notNull(),
    createdAt: tsNow("created_at"),
  },
  (table) => [
    uniqueIndex("notificacoes_chave_dedup_uidx").on(table.chaveDedup),
    index("notificacoes_org_lida_created_idx").on(
      table.organizationId,
      table.lida,
      table.createdAt,
    ),
  ],
);

export const execucoesSync = sqliteTable(
  "execucoes_sync",
  {
    id: id(),
    tipo: text("tipo").$type<"MANUAL" | "CRON">().notNull().default("MANUAL"),
    status: text("status")
      .$type<"OK" | "PARCIAL" | "ERRO">()
      .notNull()
      .default("OK"),
    novasLicitacoes: integer("novas_licitacoes").notNull().default(0),
    licitacoesAtualizadas: integer("licitacoes_atualizadas")
      .notNull()
      .default(0),
    alertasGerados: integer("alertas_gerados").notNull().default(0),
    erroDetalhe: text("erro_detalhe"),
    janelaInicio: text("janela_inicio"),
    janelaFim: text("janela_fim"),
    modalidades: jsonArr<number>("modalidades"),
    paginasLidas: integer("paginas_lidas").notNull().default(0),
    totalEsperado: integer("total_esperado").notNull().default(0),
    totalRecebido: integer("total_recebido").notNull().default(0),
    coberturaCompleta: bool("cobertura_completa").notNull().default(false),
    detalheModalidades: jsonArr<DetalheModalidadeSync>("detalhe_modalidades"),
    iniciadoAt: tsNow("iniciado_at"),
    finalizadoAt: ts("finalizado_at"),
  },
  (table) => [index("execucoes_sync_iniciado_idx").on(table.iniciadoAt)],
);

export const boletins = sqliteTable(
  "boletins",
  {
    id: id(),
    organizationId: org(),
    dataReferencia: text("data_referencia").notNull(),
    slot: text("slot").$type<BoletimSlot>().notNull(),
    totalNovas: integer("total_novas").notNull().default(0),
    enviadoAt: ts("enviado_at"),
    createdAt: tsNow("created_at"),
  },
  (table) => [
    index("boletins_org_created_idx").on(table.organizationId, table.createdAt),
  ],
);

export const boletimItens = sqliteTable(
  "boletim_itens",
  {
    id: id(),
    boletimId: text("boletim_id")
      .notNull()
      .references(() => boletins.id, { onDelete: "cascade" }),
    licitacaoId: text("licitacao_id")
      .notNull()
      .references(() => licitacoes.id, { onDelete: "cascade" }),
    regraAlertaId: text("regra_alerta_id").references(() => alertasRegras.id, {
      onDelete: "set null",
    }),
    familia: text("familia"),
    motivos: jsonArr<string>("motivos"),
    relevancia: integer("relevancia").notNull().default(0),
    lido: bool("lido").notNull().default(false),
    descartado: bool("descartado").notNull().default(false),
    createdAt: tsNow("created_at"),
  },
  (table) => [
    uniqueIndex("boletim_itens_boletim_licitacao_uidx").on(
      table.boletimId,
      table.licitacaoId,
    ),
    index("boletim_itens_status_idx").on(
      table.boletimId,
      table.lido,
      table.descartado,
    ),
    index("boletim_itens_licitacao_idx").on(table.licitacaoId),
  ],
);

export const editalPerguntas = sqliteTable(
  "edital_perguntas",
  {
    id: id(),
    licitacaoId: text("licitacao_id")
      .notNull()
      .references(() => licitacoes.id, { onDelete: "cascade" }),
    pergunta: text("pergunta").notNull(),
    resposta: text("resposta").notNull(),
    createdAt: tsNow("created_at"),
  },
  (table) => [
    index("edital_perguntas_licitacao_created_idx").on(
      table.licitacaoId,
      table.createdAt,
    ),
  ],
);

export const chatMonitoramentos = sqliteTable(
  "chat_monitoramentos",
  {
    id: id(),
    organizationId: org(),
    oportunidadeId: text("oportunidade_id")
      .notNull()
      .references(() => oportunidades.id, { onDelete: "cascade" }),
    portal: text("portal").$type<ChatPortal>().notNull().default("OUTRO"),
    urlSala: text("url_sala").notNull(),
    identificadorExterno: text("identificador_externo"),
    ativo: bool("ativo").notNull().default(true),
    ultimaVerificacaoAt: ts("ultima_verificacao_at"),
    createdAt: tsNow("created_at"),
  },
  (table) => [
    index("chat_monitoramentos_org_ativo_idx").on(
      table.organizationId,
      table.ativo,
    ),
    index("chat_monitoramentos_oportunidade_idx").on(table.oportunidadeId),
    index("chat_monitoramentos_identificador_idx").on(
      table.identificadorExterno,
    ),
  ],
);

export const chatMensagens = sqliteTable(
  "chat_mensagens",
  {
    id: id(),
    monitoramentoId: text("monitoramento_id")
      .notNull()
      .references(() => chatMonitoramentos.id, { onDelete: "cascade" }),
    remetente: text("remetente").$type<ChatRemetente>().notNull().default("OUTRO"),
    autorNome: text("autor_nome"),
    conteudo: text("conteudo").notNull(),
    enviadaEm: ts("enviada_em").notNull(),
    critica: bool("critica").notNull().default(false),
    lida: bool("lida").notNull().default(false),
    hashUnico: text("hash_unico").notNull(),
    createdAt: tsNow("created_at"),
  },
  (table) => [
    uniqueIndex("chat_mensagens_hash_unico_uidx").on(table.hashUnico),
    index("chat_mensagens_mon_enviada_idx").on(
      table.monitoramentoId,
      table.enviadaEm,
    ),
    index("chat_mensagens_lida_critica_idx").on(table.lida, table.critica),
  ],
);

/** Cofre de documentos no D1 (R2 não habilitado): arquivo fatiado em base64. */
export const documentoChunks = sqliteTable(
  "documento_chunks",
  {
    id: id(),
    storageKey: text("storage_key").notNull(),
    chunkIndex: integer("chunk_index").notNull(),
    dataBase64: text("data_base64").notNull(),
    createdAt: tsNow("created_at"),
  },
  (table) => [
    index("documento_chunks_key_idx").on(table.storageKey, table.chunkIndex),
  ],
);
