-- Limpeza dos registros de exemplo que o seed antigo deixou no D1 de
-- produção (conferido em 01/01/2027: 6 licitações legadas do seed com
-- origem "PNCP", 4 certidões fictícias no Cofre e o que pendura nelas).
-- Roda junto do próximo deploy: npm run db:migrate:d1
-- Só apaga os registros inventados identificados abaixo; dado real
-- (PNCP e cadastros do usuário) não é tocado.

-- Arquivos (chunks) das 4 certidões fictícias do Cofre.
DELETE FROM documento_chunks
WHERE 'd1://' || storage_key IN (
  SELECT arquivo_url FROM documentos
  WHERE numero_documento IN (
    '2025-RFB-881294',
    '2026-CRF-55012',
    'CNDT-9920144/2026',
    'JUCESP-35260119'
  )
);

-- As 4 certidões fictícias (oportunidade_documentos volta a NULL via FK).
DELETE FROM documentos
WHERE numero_documento IN (
  '2025-RFB-881294',
  '2026-CRF-55012',
  'CNDT-9920144/2026',
  'JUCESP-35260119'
);

-- Filtros salvos de exemplo, se existirem.
DELETE FROM filtros_salvos WHERE nome LIKE '[Exemplo]%';

-- Licitações de exemplo: marcadas SEED_EXEMPLO ou as 6 legadas do seed
-- antigo (números inventados). Itens, oportunidades (com notas, eventos
-- e checklist), itens de boletim e análises somem em cascata via FK.
DELETE FROM licitacoes
WHERE origem = 'SEED_EXEMPLO'
   OR numero_controle_pncp IN (
     '46395000000139-1-000101/2026',
     '18715383000140-1-000202/2026',
     '42498733000148-1-000303/2026',
     '76417005000186-1-000404/2026',
     '00394460000141-1-000505/2026',
     '92963560000160-1-000606/2026'
   );
