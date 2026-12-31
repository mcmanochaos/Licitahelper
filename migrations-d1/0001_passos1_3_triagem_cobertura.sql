-- Passos 1-3 (base limpa, varredura PNCP confiável, triagem PrimeUp)
-- sobre o D1 já existente em produção. Só adiciona colunas; nenhum dado
-- existente é apagado ou alterado.
ALTER TABLE licitacoes ADD COLUMN ultima_vez_visto_em integer;

ALTER TABLE execucoes_sync ADD COLUMN janela_inicio text;
ALTER TABLE execucoes_sync ADD COLUMN janela_fim text;
ALTER TABLE execucoes_sync ADD COLUMN modalidades text NOT NULL DEFAULT '[]';
ALTER TABLE execucoes_sync ADD COLUMN paginas_lidas integer NOT NULL DEFAULT 0;
ALTER TABLE execucoes_sync ADD COLUMN total_esperado integer NOT NULL DEFAULT 0;
ALTER TABLE execucoes_sync ADD COLUMN total_recebido integer NOT NULL DEFAULT 0;
ALTER TABLE execucoes_sync ADD COLUMN cobertura_completa integer NOT NULL DEFAULT 0;
ALTER TABLE execucoes_sync ADD COLUMN detalhe_modalidades text NOT NULL DEFAULT '[]';

ALTER TABLE boletim_itens ADD COLUMN familia text;
ALTER TABLE boletim_itens ADD COLUMN motivos text NOT NULL DEFAULT '[]';
ALTER TABLE boletim_itens ADD COLUMN relevancia integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS documento_chunks (
  id text PRIMARY KEY NOT NULL,
  storage_key text NOT NULL,
  chunk_index integer NOT NULL,
  data_base64 text NOT NULL,
  created_at integer NOT NULL
);
CREATE INDEX IF NOT EXISTS documento_chunks_key_idx
  ON documento_chunks (storage_key, chunk_index);
