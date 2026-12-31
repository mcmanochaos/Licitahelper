import * as pg from "./schema-pg";
import * as sqlite from "./schema-sqlite";

/**
 * Seleção de dialeto:
 * - Local (PGlite/Postgres): schema-pg.ts
 * - Cloudflare Workers + D1 (DB_DRIVER=d1): schema-sqlite.ts
 *
 * Os tipos exportados são os do Postgres; em runtime, com D1, as tabelas
 * são as SQLite equivalentes (mesmos nomes de tabela/coluna).
 */
export const IS_D1 =
  process.env.DB_DRIVER === "d1" ||
  process.env.NEXT_PUBLIC_DB_DRIVER === "d1";

function pick<T>(pgTable: T, sqliteTable: unknown): T {
  return (IS_D1 ? sqliteTable : pgTable) as T;
}

export const licitacoes = pick(pg.licitacoes, sqlite.licitacoes);
export const itensLicitacao = pick(pg.itensLicitacao, sqlite.itensLicitacao);
export const filtrosSalvos = pick(pg.filtrosSalvos, sqlite.filtrosSalvos);
export const oportunidades = pick(pg.oportunidades, sqlite.oportunidades);
export const oportunidadeNotas = pick(
  pg.oportunidadeNotas,
  sqlite.oportunidadeNotas,
);
export const oportunidadeEventos = pick(
  pg.oportunidadeEventos,
  sqlite.oportunidadeEventos,
);
export const documentos = pick(pg.documentos, sqlite.documentos);
export const oportunidadeDocumentos = pick(
  pg.oportunidadeDocumentos,
  sqlite.oportunidadeDocumentos,
);
export const perfilEmpresa = pick(pg.perfilEmpresa, sqlite.perfilEmpresa);
export const analisesEdital = pick(pg.analisesEdital, sqlite.analisesEdital);
export const alertasRegras = pick(pg.alertasRegras, sqlite.alertasRegras);
export const notificacoes = pick(pg.notificacoes, sqlite.notificacoes);
export const execucoesSync = pick(pg.execucoesSync, sqlite.execucoesSync);
export const boletins = pick(pg.boletins, sqlite.boletins);
export const boletimItens = pick(pg.boletimItens, sqlite.boletimItens);
export const editalPerguntas = pick(
  pg.editalPerguntas,
  sqlite.editalPerguntas,
);
export const chatMonitoramentos = pick(
  pg.chatMonitoramentos,
  sqlite.chatMonitoramentos,
);
export const chatMensagens = pick(pg.chatMensagens, sqlite.chatMensagens);

export {
  oportunidadeStatusEnum,
  oportunidadePrioridadeEnum,
  oportunidadeEventoTipoEnum,
  documentoCategoriaEnum,
  oportunidadeDocumentoStatusEnum,
  analiseFonteEnum,
  analiseVereditoEnum,
  notificacaoTipoEnum,
  syncTipoEnum,
  syncStatusEnum,
  boletimSlotEnum,
  chatPortalEnum,
  chatRemetenteEnum,
} from "./schema-pg";
export type {
  ExigenciaHabilitacao,
  PrazoCriticoIA,
  ArmadilhaRiscoIA,
  ItemExtraidoIA,
  CanalNotificacao,
  DetalheModalidadeSync,
  Licitacao,
  NewLicitacao,
  ItemLicitacao,
  NewItemLicitacao,
  FiltroSalvo,
  Oportunidade,
  OportunidadeStatus,
  OportunidadePrioridade,
  OportunidadeEventoTipo,
  OportunidadeNota,
  OportunidadeEvento,
  Documento,
  DocumentoCategoria,
  OportunidadeDocumento,
  OportunidadeDocumentoStatus,
  PerfilEmpresa,
  AnaliseEdital,
  AnaliseFonte,
  AnaliseVeredito,
  AlertaRegra,
  Notificacao,
  NotificacaoTipo,
  ExecucaoSync,
  Boletim,
  BoletimSlot,
  BoletimItem,
  EditalPergunta,
  ChatMonitoramento,
  ChatPortal,
  ChatMensagem,
  ChatRemetente,
} from "./schema-pg";
export { documentoChunks } from "./schema-sqlite";
