import {
  pgTable,
  pgEnum,
  uuid,
  text,
  varchar,
  char,
  integer,
  numeric,
  boolean,
  timestamp,
  date,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { DEFAULT_ORGANIZATION_ID } from "@/lib/tenant";

// ============================================================
// Fase 2 — Enums PostgreSQL
// ============================================================

export const oportunidadeStatusEnum = pgEnum("oportunidade_status", [
  "TRIAGEM",
  "ANALISE",
  "PROPOSTA",
  "DISPUTA",
  "GANHA",
  "PERDIDA",
  "DESCARTADA",
]);

export const oportunidadePrioridadeEnum = pgEnum("oportunidade_prioridade", [
  "BAIXA",
  "MEDIA",
  "ALTA",
]);

export const oportunidadeEventoTipoEnum = pgEnum("oportunidade_evento_tipo", [
  "ABERTURA",
  "IMPUGNACAO",
  "ESCLARECIMENTO",
  "DISPUTA",
  "ENTREGA",
  "OUTRO",
]);

export const documentoCategoriaEnum = pgEnum("documento_categoria", [
  "CERTIDAO_FEDERAL",
  "CERTIDAO_ESTADUAL",
  "CERTIDAO_MUNICIPAL",
  "FGTS",
  "TRABALHISTA",
  "BALANCO",
  "CONTRATO_SOCIAL",
  "ATESTADO_TECNICO",
  "PROCURACAO",
  "OUTRO",
]);

export const oportunidadeDocumentoStatusEnum = pgEnum(
  "oportunidade_documento_status",
  ["PENDENTE", "ANEXADO", "NAO_APLICAVEL"],
);

// ============================================================
// Fases 3 & 4 — Enums PostgreSQL
// ============================================================

export const analiseFonteEnum = pgEnum("analise_fonte", [
  "PDF_UPLOAD",
  "PNCP_ANEXO",
  "OBJETO_PNCP",
]);

export const analiseVereditoEnum = pgEnum("analise_veredito", [
  "PARTICIPAR",
  "AVALIAR",
  "EVITAR",
]);

export const notificacaoTipoEnum = pgEnum("notificacao_tipo", [
  "NOVA_LICITACAO",
  "ALTERACAO_EDITAL",
  "CERTIDAO_VENCIMENTO",
  "PRAZO_PROXIMO",
  "SYNC",
]);

export const syncTipoEnum = pgEnum("sync_tipo", ["MANUAL", "CRON"]);

export const syncStatusEnum = pgEnum("sync_status", ["OK", "PARCIAL", "ERRO"]);

// ============================================================
// Foco Operacional — Boletins, Q&A Edital e Chat do Pregoeiro
// ============================================================

export const boletimSlotEnum = pgEnum("boletim_slot", [
  "09H",
  "13H",
  "18H",
  "MANUAL",
]);

export const chatPortalEnum = pgEnum("chat_portal", [
  "COMPRAS_GOV",
  "PORTAL_CP",
  "BLL",
  "LICITACOES_E",
  "LICITAR_DIGITAL",
  "BBMNET",
  "OUTRO",
]);

export const chatRemetenteEnum = pgEnum("chat_remetente", [
  "PREGOEIRO",
  "SISTEMA",
  "LICITANTE",
  "OUTRO",
]);

// ============================================================
// Fase 1 — Licitações, Itens e Filtros Salvos
// ============================================================

export const licitacoes = pgTable(
  "licitacoes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    numeroControlePNCP: text("numero_controle_pncp").notNull(),
    cnpjOrgao: varchar("cnpj_orgao", { length: 14 }).notNull(),
    razaoSocialOrgao: text("razao_social_orgao").notNull(),
    uf: char("uf", { length: 2 }).notNull(),
    municipio: text("municipio"),
    modalidade: text("modalidade").notNull(),
    codigoModalidade: integer("codigo_modalidade"),
    objeto: text("objeto").notNull(),
    valorEstimado: numeric("valor_estimado", { precision: 18, scale: 2 }),
    dataPublicacao: timestamp("data_publicacao", { withTimezone: true }),
    dataAberturaProposta: timestamp("data_abertura_proposta", {
      withTimezone: true,
    }),
    dataEncerramentoProposta: timestamp("data_encerramento_proposta", {
      withTimezone: true,
    }),
    status: text("status").notNull(),
    urlEdital: text("url_edital"),
    origem: text("origem").notNull().default("PNCP"),
    anoCompra: integer("ano_compra"),
    sequencialCompra: integer("sequencial_compra"),
    numeroCompra: text("numero_compra"),
    modoDisputa: text("modo_disputa"),
    srp: boolean("srp"),
    itensSincronizadosEm: timestamp("itens_sincronizados_em", {
      withTimezone: true,
    }),
    // Última varredura PNCP (publicação ou atualização) que viu este registro.
    ultimaVezVistoEm: timestamp("ultima_vez_visto_em", {
      withTimezone: true,
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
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

export const itensLicitacao = pgTable(
  "itens_licitacao",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    licitacaoId: uuid("licitacao_id")
      .notNull()
      .references(() => licitacoes.id, { onDelete: "cascade" }),
    numeroItem: integer("numero_item").notNull(),
    descricao: text("descricao").notNull(),
    quantidade: numeric("quantidade", { precision: 18, scale: 4 }),
    unidade: text("unidade"),
    valorUnitarioEstimado: numeric("valor_unitario_estimado", {
      precision: 18,
      scale: 4,
    }),
    valorTotal: numeric("valor_total", { precision: 18, scale: 2 }),
  },
  (table) => [
    uniqueIndex("itens_licitacao_licitacao_numero_uidx").on(
      table.licitacaoId,
      table.numeroItem,
    ),
    index("itens_licitacao_licitacao_idx").on(table.licitacaoId),
  ],
);

export const filtrosSalvos = pgTable(
  "filtros_salvos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .default(DEFAULT_ORGANIZATION_ID),
    nome: text("nome").notNull(),
    palavrasInclusao: text("palavras_inclusao").array().notNull().default([]),
    palavrasExclusao: text("palavras_exclusao").array().notNull().default([]),
    ufs: text("ufs").array().notNull().default([]),
    modalidades: text("modalidades").array().notNull().default([]),
    valorMin: numeric("valor_min", { precision: 18, scale: 2 }),
    valorMax: numeric("valor_max", { precision: 18, scale: 2 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("filtros_salvos_org_idx").on(table.organizationId)],
);

// ============================================================
// Fase 2 — Oportunidades (Kanban), Notas, Eventos, Documentos
// ============================================================

export const oportunidades = pgTable(
  "oportunidades",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .default(DEFAULT_ORGANIZATION_ID),
    licitacaoId: uuid("licitacao_id")
      .notNull()
      .references(() => licitacoes.id, { onDelete: "cascade" }),
    status: oportunidadeStatusEnum("status").notNull().default("TRIAGEM"),
    favorito: boolean("favorito").notNull().default(false),
    prioridade: oportunidadePrioridadeEnum("prioridade")
      .notNull()
      .default("MEDIA"),
    valorProposta: numeric("valor_proposta", { precision: 18, scale: 2 }),
    motivoPerda: text("motivo_perda"),
    responsavel: text("responsavel"),
    ordem: integer("ordem").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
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

export const oportunidadeNotas = pgTable(
  "oportunidade_notas",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    oportunidadeId: uuid("oportunidade_id")
      .notNull()
      .references(() => oportunidades.id, { onDelete: "cascade" }),
    autor: text("autor").notNull().default("Equipe"),
    conteudo: text("conteudo").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("oportunidade_notas_oportunidade_created_idx").on(
      table.oportunidadeId,
      table.createdAt,
    ),
  ],
);

export const oportunidadeEventos = pgTable(
  "oportunidade_eventos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    oportunidadeId: uuid("oportunidade_id")
      .notNull()
      .references(() => oportunidades.id, { onDelete: "cascade" }),
    titulo: text("titulo").notNull(),
    tipo: oportunidadeEventoTipoEnum("tipo").notNull().default("OUTRO"),
    dataHora: timestamp("data_hora", { withTimezone: true }).notNull(),
    concluido: boolean("concluido").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("oportunidade_eventos_oportunidade_data_idx").on(
      table.oportunidadeId,
      table.dataHora,
    ),
    index("oportunidade_eventos_data_idx").on(table.dataHora),
  ],
);

export const documentos = pgTable(
  "documentos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .default(DEFAULT_ORGANIZATION_ID),
    nome: text("nome").notNull(),
    categoria: documentoCategoriaEnum("categoria").notNull(),
    numeroDocumento: text("numero_documento"),
    orgaoEmissor: text("orgao_emissor"),
    dataEmissao: date("data_emissao"),
    dataValidade: date("data_validade"),
    arquivoUrl: text("arquivo_url").notNull(),
    mimeType: text("mime_type").notNull(),
    tamanhoBytes: integer("tamanho_bytes").notNull(),
    observacoes: text("observacoes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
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

export const oportunidadeDocumentos = pgTable(
  "oportunidade_documentos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    oportunidadeId: uuid("oportunidade_id")
      .notNull()
      .references(() => oportunidades.id, { onDelete: "cascade" }),
    documentoId: uuid("documento_id").references(() => documentos.id, {
      onDelete: "set null",
    }),
    nomeExigido: text("nome_exigido").notNull(),
    obrigatorio: boolean("obrigatorio").notNull().default(true),
    status: oportunidadeDocumentoStatusEnum("status")
      .notNull()
      .default("PENDENTE"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("oportunidade_documentos_oportunidade_idx").on(table.oportunidadeId),
    index("oportunidade_documentos_documento_idx").on(table.documentoId),
  ],
);

// ============================================================
// Fases 3 & 4 — Inteligência, IA, Alertas e Monitoramento
// ============================================================

export interface ExigenciaHabilitacao {
  item: string;
  categoria: string;
  obrigatorio: boolean;
}

export interface PrazoCriticoIA {
  titulo: string;
  tipo: string;
  dataHora: string | null;
  detalhe: string;
}

export interface ArmadilhaRiscoIA {
  nivel: "ALTO" | "MEDIO" | "BAIXO";
  titulo: string;
  trechoOuMotivo: string;
}

export interface ItemExtraidoIA {
  numero: number | string;
  descricao: string;
  quantidade: number | null;
  unidade: string | null;
}

export type CanalNotificacao = "IN_APP" | "EMAIL" | "TELEGRAM" | "WEBHOOK";

export const perfilEmpresa = pgTable(
  "perfil_empresa",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .default(DEFAULT_ORGANIZATION_ID),
    razaoSocial: text("razao_social").notNull().default(""),
    cnpj: varchar("cnpj", { length: 14 }).notNull().default(""),
    ufBase: char("uf_base", { length: 2 }).notNull().default("SP"),
    municipioBase: text("municipio_base").notNull().default(""),
    palavrasAtuacao: text("palavras_atuacao").array().notNull().default([]),
    palavrasExclusao: text("palavras_exclusao").array().notNull().default([]),
    ufsAtendidas: text("ufs_atendidas").array().notNull().default([]),
    modalidadesPreferidas: text("modalidades_preferidas")
      .array()
      .notNull()
      .default([]),
    valorMinimo: numeric("valor_minimo", { precision: 18, scale: 2 }),
    valorMaximo: numeric("valor_maximo", { precision: 18, scale: 2 }),
    resumoCapacidade: text("resumo_capacidade"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("perfil_empresa_org_uidx").on(table.organizationId),
  ],
);

export const analisesEdital = pgTable(
  "analises_edital",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    licitacaoId: uuid("licitacao_id")
      .notNull()
      .references(() => licitacoes.id, { onDelete: "cascade" }),
    fonte: analiseFonteEnum("fonte").notNull().default("OBJETO_PNCP"),
    arquivoNome: text("arquivo_nome"),
    resumoExecutivo: text("resumo_executivo").notNull(),
    veredito: analiseVereditoEnum("veredito").notNull().default("AVALIAR"),
    scoreIA: integer("score_ia").notNull().default(50),
    justificativaScore: text("justificativa_score").notNull().default(""),
    exigenciasHabilitacao: jsonb("exigencias_habilitacao")
      .$type<ExigenciaHabilitacao[]>()
      .notNull()
      .default([]),
    prazosCriticos: jsonb("prazos_criticos")
      .$type<PrazoCriticoIA[]>()
      .notNull()
      .default([]),
    armadilhasRiscos: jsonb("armadilhas_riscos")
      .$type<ArmadilhaRiscoIA[]>()
      .notNull()
      .default([]),
    itensExtraidos: jsonb("itens_extraidos")
      .$type<ItemExtraidoIA[]>()
      .notNull()
      .default([]),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("analises_edital_licitacao_created_idx").on(
      table.licitacaoId,
      table.createdAt,
    ),
  ],
);

export const alertasRegras = pgTable(
  "alertas_regras",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .default(DEFAULT_ORGANIZATION_ID),
    nome: text("nome").notNull(),
    ativo: boolean("ativo").notNull().default(true),
    palavrasInclusao: text("palavras_inclusao").array().notNull().default([]),
    palavrasExclusao: text("palavras_exclusao").array().notNull().default([]),
    ufs: text("ufs").array().notNull().default([]),
    modalidades: text("modalidades").array().notNull().default([]),
    valorMin: numeric("valor_min", { precision: 18, scale: 2 }),
    valorMax: numeric("valor_max", { precision: 18, scale: 2 }),
    scoreMinimo: integer("score_minimo"),
    canais: text("canais").array().notNull().default(["IN_APP"]),
    ultimoDisparoAt: timestamp("ultimo_disparo_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("alertas_regras_org_ativo_idx").on(table.organizationId, table.ativo),
  ],
);

export const notificacoes = pgTable(
  "notificacoes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .default(DEFAULT_ORGANIZATION_ID),
    tipo: notificacaoTipoEnum("tipo").notNull(),
    titulo: text("titulo").notNull(),
    mensagem: text("mensagem").notNull(),
    linkInterno: text("link_interno"),
    licitacaoId: uuid("licitacao_id").references(() => licitacoes.id, {
      onDelete: "set null",
    }),
    lida: boolean("lida").notNull().default(false),
    chaveDedup: text("chave_dedup").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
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

export interface DetalheModalidadeSync {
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

export const execucoesSync = pgTable(
  "execucoes_sync",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tipo: syncTipoEnum("tipo").notNull().default("MANUAL"),
    status: syncStatusEnum("status").notNull().default("OK"),
    novasLicitacoes: integer("novas_licitacoes").notNull().default(0),
    licitacoesAtualizadas: integer("licitacoes_atualizadas")
      .notNull()
      .default(0),
    alertasGerados: integer("alertas_gerados").notNull().default(0),
    erroDetalhe: text("erro_detalhe"),
    // Cobertura da varredura PNCP (prova do que foi varrido).
    janelaInicio: date("janela_inicio"),
    janelaFim: date("janela_fim"),
    modalidades: integer("modalidades").array().notNull().default([]),
    paginasLidas: integer("paginas_lidas").notNull().default(0),
    totalEsperado: integer("total_esperado").notNull().default(0),
    totalRecebido: integer("total_recebido").notNull().default(0),
    coberturaCompleta: boolean("cobertura_completa")
      .notNull()
      .default(false),
    detalheModalidades: jsonb("detalhe_modalidades")
      .$type<DetalheModalidadeSync[]>()
      .notNull()
      .default([]),
    iniciadoAt: timestamp("iniciado_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    finalizadoAt: timestamp("finalizado_at", { withTimezone: true }),
  },
  (table) => [index("execucoes_sync_iniciado_idx").on(table.iniciadoAt)],
);

// ============================================================
// Boletins 3x/dia, Pergunte ao Edital e Chat do Pregoeiro
// ============================================================

export const boletins = pgTable(
  "boletins",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .default(DEFAULT_ORGANIZATION_ID),
    dataReferencia: date("data_referencia").notNull(),
    slot: boletimSlotEnum("slot").notNull(),
    totalNovas: integer("total_novas").notNull().default(0),
    enviadoAt: timestamp("enviado_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("boletins_org_created_idx").on(table.organizationId, table.createdAt),
  ],
);

export const boletimItens = pgTable(
  "boletim_itens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    boletimId: uuid("boletim_id")
      .notNull()
      .references(() => boletins.id, { onDelete: "cascade" }),
    licitacaoId: uuid("licitacao_id")
      .notNull()
      .references(() => licitacoes.id, { onDelete: "cascade" }),
    regraAlertaId: uuid("regra_alerta_id").references(() => alertasRegras.id, {
      onDelete: "set null",
    }),
    // Triagem PrimeUp: por que este item entrou no boletim.
    familia: text("familia"),
    motivos: jsonb("motivos").$type<string[]>().notNull().default([]),
    relevancia: integer("relevancia").notNull().default(0),
    lido: boolean("lido").notNull().default(false),
    descartado: boolean("descartado").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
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

export const editalPerguntas = pgTable(
  "edital_perguntas",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    licitacaoId: uuid("licitacao_id")
      .notNull()
      .references(() => licitacoes.id, { onDelete: "cascade" }),
    pergunta: text("pergunta").notNull(),
    resposta: text("resposta").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("edital_perguntas_licitacao_created_idx").on(
      table.licitacaoId,
      table.createdAt,
    ),
  ],
);

export const chatMonitoramentos = pgTable(
  "chat_monitoramentos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .default(DEFAULT_ORGANIZATION_ID),
    oportunidadeId: uuid("oportunidade_id")
      .notNull()
      .references(() => oportunidades.id, { onDelete: "cascade" }),
    portal: chatPortalEnum("portal").notNull().default("OUTRO"),
    urlSala: text("url_sala").notNull(),
    identificadorExterno: text("identificador_externo"),
    ativo: boolean("ativo").notNull().default(true),
    ultimaVerificacaoAt: timestamp("ultima_verificacao_at", {
      withTimezone: true,
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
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

export const chatMensagens = pgTable(
  "chat_mensagens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    monitoramentoId: uuid("monitoramento_id")
      .notNull()
      .references(() => chatMonitoramentos.id, { onDelete: "cascade" }),
    remetente: chatRemetenteEnum("remetente").notNull().default("OUTRO"),
    autorNome: text("autor_nome"),
    conteudo: text("conteudo").notNull(),
    enviadaEm: timestamp("enviada_em", { withTimezone: true }).notNull(),
    critica: boolean("critica").notNull().default(false),
    lida: boolean("lida").notNull().default(false),
    hashUnico: text("hash_unico").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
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

// ============================================================
// Types
// ============================================================

export type Licitacao = typeof licitacoes.$inferSelect;
export type NewLicitacao = typeof licitacoes.$inferInsert;
export type ItemLicitacao = typeof itensLicitacao.$inferSelect;
export type NewItemLicitacao = typeof itensLicitacao.$inferInsert;
export type FiltroSalvo = typeof filtrosSalvos.$inferSelect;
export type Oportunidade = typeof oportunidades.$inferSelect;
export type OportunidadeStatus = (typeof oportunidadeStatusEnum.enumValues)[number];
export type OportunidadePrioridade = (typeof oportunidadePrioridadeEnum.enumValues)[number];
export type OportunidadeEventoTipo = (typeof oportunidadeEventoTipoEnum.enumValues)[number];
export type OportunidadeNota = typeof oportunidadeNotas.$inferSelect;
export type OportunidadeEvento = typeof oportunidadeEventos.$inferSelect;
export type Documento = typeof documentos.$inferSelect;
export type DocumentoCategoria = (typeof documentoCategoriaEnum.enumValues)[number];
export type OportunidadeDocumento = typeof oportunidadeDocumentos.$inferSelect;
export type OportunidadeDocumentoStatus =
  (typeof oportunidadeDocumentoStatusEnum.enumValues)[number];
export type PerfilEmpresa = typeof perfilEmpresa.$inferSelect;
export type AnaliseEdital = typeof analisesEdital.$inferSelect;
export type AnaliseFonte = (typeof analiseFonteEnum.enumValues)[number];
export type AnaliseVeredito = (typeof analiseVereditoEnum.enumValues)[number];
export type AlertaRegra = typeof alertasRegras.$inferSelect;
export type Notificacao = typeof notificacoes.$inferSelect;
export type NotificacaoTipo = (typeof notificacaoTipoEnum.enumValues)[number];
export type ExecucaoSync = typeof execucoesSync.$inferSelect;
export type Boletim = typeof boletins.$inferSelect;
export type BoletimSlot = (typeof boletimSlotEnum.enumValues)[number];
export type BoletimItem = typeof boletimItens.$inferSelect;
export type EditalPergunta = typeof editalPerguntas.$inferSelect;
export type ChatMonitoramento = typeof chatMonitoramentos.$inferSelect;
export type ChatPortal = (typeof chatPortalEnum.enumValues)[number];
export type ChatMensagem = typeof chatMensagens.$inferSelect;
export type ChatRemetente = (typeof chatRemetenteEnum.enumValues)[number];
