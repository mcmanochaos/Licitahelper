# SPEC.md — LicitaHelper

Especificação técnica do **LicitaHelper**, um portal de inteligência e busca de licitações brasileiras com foco em velocidade, filtragem precisa, gestão de pipeline (Kanban), cofre de documentação e preparação para recursos de IA.

- **Fase 1 (MVP):** Busca rápida, filtros salvos e ingestão oficial do PNCP.
- **Fase 2 (Gestão de Licitações e Documentação):** Pipeline Kanban, notas, prazos/agenda, cofre de certidões com controle de vencimento e checklist vinculado às oportunidades.

> **Status (31/12/2026):** Fases 1–4 implementadas, rodando localmente
> e **online na Cloudflare** (Workers + D1 via OpenNext, plano Free,
> https://licitahelper.manochaos.workers.dev, protegido por senha
> `APP_PASSWORD`; cron de boletins 09h/13h/18h e monitor PNCP horário
> fatiado por modalidade para caber no Free). Passos 1–3 do plano de uso real concluídos:
> base limpa sem nenhum dado de exemplo (seed removido em 01/01/2027;
> limpeza dos registros antigos do D1 em `migrations-d1/0002_limpeza_exemplos.sql`,
> para rodar junto do próximo deploy), perfil PrimeUp criado automaticamente,
> varredura PNCP confiável por janela de publicação/atualização com
> paginação completa, checkpoint e cobertura gravados em `execucoes_sync`
> (saúde em Configurações e `GET /api/sync/saude`), e triagem PrimeUp
> explicável (`src/lib/inteligencia/triagem.ts`) alimentando boletim,
> monitoramento e score. Próximos: validação com uso real, IA de edital
> validada, chat do pregoeiro com fonte real e **multi-fonte** — o
> Conlicitação puxa de diversos sites, não só do PNCP (lembrete do
> Marcio em 31/12/2026); adicionar portais/diários como fontes é um
> passo próprio depois do deploy, ainda não implementado.
> Uso e comandos no [README.md](README.md). As seções abaixo registram o
> desenho original das fases; onde divergirem do código, vale o código.

---

## 1. Visão Geral do Produto

- **Nome:** LicitaHelper
- **Proposta:** Experiência moderna e rápida para encontrar, filtrar, acompanhar e organizar a documentação de licitações públicas brasileiras (no estilo ConLicitação), usando exclusivamente dados públicos oficiais e arquitetura preparada para multi-tenant e recursos de IA.
- **Fonte de dados:** API pública aberta do **PNCP (Portal Nacional de Contratações Públicas)** — sem necessidade de autenticação.
- **Escopo da Fase 1 (MVP):**
  1. Modelagem relacional em PostgreSQL (`licitacoes`, `itens_licitacao`, `filtros_salvos`).
  2. Serviço de ingestão resiliente (`src/lib/pncp/sync.ts`) consumindo `GET https://pncp.gov.br/api/consulta/v1/contratacoes/proposta` e itens sob demanda.
  3. Busca rápida com palavras-chave de inclusão e exclusão de termos.
  4. Filtros laterais (UF, modalidade, data de abertura e faixa de valor) sincronizados na URL + filtros salvos persistidos no banco.
  5. Listagem em cards limpos com destaque visual de prazo restante e link direto para o edital oficial.
  6. Página de detalhes da licitação (`/licitacoes/[id]`) com tabela de itens.
- **Escopo da Fase 2 (Gestão e Documentação):**
  1. Modelagem multi-tenant ready (`organization_id`) para `oportunidades`, `oportunidade_notas`, `oportunidade_eventos`, `documentos` e `oportunidade_documentos`.
  2. Botão **"Salvar / Enviar para Kanban"** e ação de favoritar nos cards de `/` e na página `/licitacoes/[id]`.
  3. Pipeline `/kanban` com drag-and-drop (`@dnd-kit/core`), ordenação atômica, optimistic UI e Drawer de gestão com abas *Resumo*, *Notas*, *Checklist de Documentos* e *Prazos*.
  4. Cofre de Certidões `/documentos` com storage desacoplado (`src/lib/storage.ts`), validação de upload, badges automáticos de vencimento e substituição de versão.
  5. Visão consolidada `/agenda` misturando aberturas de oportunidades ativas e eventos cadastrados.
  6. Navbar / Sidebar unificada com badge numérico de certidões **vencidas ou vencendo em até 7 dias**.

---

## 2. Stack Tecnológica

| Camada | Tecnologia | Observações |
| :--- | :--- | :--- |
| Framework | **Next.js** (App Router, TypeScript estrito) | React Server Components + Route Handlers / Server Actions. |
| Estilização & UI | **Tailwind CSS** + **shadcn/ui** | Baseado em Radix UI + `lucide-react`. |
| Banco de Dados | **PostgreSQL 16** | `docker-compose.yml` para ambiente local; extensões `pg_trgm` e `unaccent` para busca em português. |
| ORM | **Drizzle ORM** (`drizzle-orm`, `drizzle-kit`, `postgres`) | Runtime enxuto, arrays `text[]` nativos, `onConflictDoUpdate` e transações tipadas. |
| Validação | **Zod** | Validação de payloads PNCP, query params, uploads e formulários. |
| Formulários (Fase 2) | **React Hook Form** + `@hookform/resolvers` | Validação integrada com schemas Zod (modais de documentos, notas e eventos). |
| Drag-and-Drop (Fase 2) | **`@dnd-kit/core`**, **`@dnd-kit/sortable`**, **`@dnd-kit/utilities`** | Kanban acessível com suporte a pointer e teclado + optimistic UI. |
| Storage (Fase 2) | Interface **`StorageProvider`** (`src/lib/storage.ts`) | Adapter local `./uploads` em dev; preparado para troca transparente por S3 / Supabase Storage. |
| Multi-tenant Ready (Fase 2) | **`src/lib/tenant.ts`** | Constante `DEFAULT_ORGANIZATION_ID = 'default-workspace'` enquanto Auth não está ativo. |
| Scripts CLI | **tsx** | Execução direta de `scripts/sync-pncp.ts` e `scripts/boletim.ts`. |

### Por que Drizzle ORM em vez de Prisma?
1. **Runtime mais enxuto:** não depende de binary engine/query engine separado, resultando em cold starts menores e bundle mais leve.
2. **Aderência nativa ao PostgreSQL:** suporte direto a enums (`pgEnum`), arrays (`text[]` para `filtros_salvos`), `ILIKE` / `unaccent` / trigramas (`pg_trgm`) e SQL tipado.
3. **Upsert e transações performáticas:** `onConflictDoUpdate` em lote sobre `numero_controle_pncp` e `db.transaction()` para reordenação atômica do Kanban.
4. **Tipagem e migrations transparentes:** o schema em TypeScript gera migrations SQL limpas e fáceis de auditar.

---

## 3. Arquitetura de Alto Nível

```mermaid
flowchart LR
    PNCP["API Pública PNCP\n(contratacoes/proposta + itens)"]
    Sync["Ingestão PNCP\n(src/lib/pncp/sync.ts)"]
    CLI["CLI\n(scripts/sync-pncp.ts | boletim.ts)"]
    DB[("PostgreSQL 16\nFase 1: licitacoes, itens_licitacao, filtros_salvos\nFase 2: oportunidades, notas, eventos, documentos, checklist")]
    Storage["StorageProvider\n(src/lib/storage.ts)\nLocal ./uploads | S3 / Supabase"]
    App["Next.js App Router\n(SSR + Route Handlers)"]
    UI["Interface Web\n/ | /licitacoes/[id] | /kanban | /documentos | /agenda"]

    PNCP --> Sync
    CLI --> Sync
    CLI --> DB
    Sync -->|"Upsert por numeroControlePNCP"| DB
    DB --> App
    App --> Storage
    App --> UI
    UI -->|"Upload / Download seguro"| App
    UI -->|"Sincronização sob demanda de itens"| App
    App -.->|"GET .../itens (cache em DB)"| PNCP
```

---

## 4. Modelagem de Banco de Dados (PostgreSQL + Drizzle)

> **Convenções:**
> - Colunas em `snake_case` no PostgreSQL e propriedades em `camelCase` no TypeScript/Drizzle.
> - Multi-tenant ready na Fase 2: entidades operacionais (`oportunidades`, `documentos`) possuem `organization_id` (`NOT NULL DEFAULT 'default-workspace'`), centralizado em `src/lib/tenant.ts`.

### 4.1. Tabela `licitacoes` (Fase 1)

| Coluna SQL | Campo Drizzle | Tipo PostgreSQL | Restrições / Default | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `uuid` | `PK`, `DEFAULT gen_random_uuid()` | Identificador interno usado nas rotas `/licitacoes/[id]`. |
| `numero_controle_pncp` | `numeroControlePNCP` | `text` | `NOT NULL`, `UNIQUE` | Chave natural oficial no PNCP (ex.: `00394460000141-1-000001/2026`). |
| `cnpj_orgao` | `cnpjOrgao` | `varchar(14)` | `NOT NULL` | CNPJ do órgão contratante (apenas dígitos). |
| `razao_social_orgao` | `razaoSocialOrgao` | `text` | `NOT NULL` | Razão social do órgão contratante. |
| `uf` | `uf` | `char(2)` | `NOT NULL` | Sigla da UF da unidade compradora (ex.: `SP`, `MG`). |
| `municipio` | `municipio` | `text` | `NULL` | Nome do município da unidade compradora. |
| `modalidade` | `modalidade` | `text` | `NOT NULL` | Nome da modalidade (ex.: `Pregão - Eletrônico`). |
| `codigo_modalidade` | `codigoModalidade` | `integer` | `NULL` | Código numérico oficial de domínio do PNCP. |
| `objeto` | `objeto` | `text` | `NOT NULL` | Descrição do objeto da licitação (`objetoCompra`). |
| `valor_estimado` | `valorEstimado` | `numeric(18, 2)` | `NULL` | Valor total estimado em BRL (`NULL` se sigiloso/não informado). |
| `data_publicacao` | `dataPublicacao` | `timestamptz` | `NULL` | Data/hora de publicação no PNCP. |
| `data_abertura_proposta` | `dataAberturaProposta` | `timestamptz` | `NULL` | Data/hora de abertura do recebimento de propostas. |
| `data_encerramento_proposta` | `dataEncerramentoProposta` | `timestamptz` | `NULL` | Data/hora de encerramento do recebimento de propostas. |
| `status` | `status` | `text` | `NOT NULL` | Situação atual (ex.: `Divulgada no PNCP`, `Suspensa`, `Anulada`, `Encerrada`). |
| `url_edital` | `urlEdital` | `text` | `NULL` | Prioriza `linkSistemaOrigem`; fallback para `https://pncp.gov.br/app/editais/{cnpj}/{ano}/{sequencial}`. |
| `origem` | `origem` | `text` | `NOT NULL`, `DEFAULT 'PNCP'` | Origem da licitação. |
| `ano_compra` | `anoCompra` | `integer` | `NULL` | Ano da contratação. |
| `sequencial_compra` | `sequencialCompra` | `integer` | `NULL` | Sequencial da contratação no PNCP. |
| `numero_compra` | `numeroCompra` | `text` | `NULL` | Número da compra/edital exibido ao usuário. |
| `modo_disputa` | `modoDisputa` | `text` | `NULL` | Nome do modo de disputa (ex.: `Aberto`, `Aberto-Fechado`). |
| `srp` | `srp` | `boolean` | `NULL` | Indica se é Sistema de Registro de Preços. |
| `itens_sincronizados_em` | `itensSincronizadosEm` | `timestamptz` | `NULL` | Timestamp do último cache dos itens no PNCP. |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Data de inserção local. |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Data da última atualização local. |

**Índices em `licitacoes`:**
- `UNIQUE (numero_controle_pncp)`
- `GIN (objeto gin_trgm_ops)` e `GIN (razao_social_orgao gin_trgm_ops)` (extensão `pg_trgm`).
- `B-tree` em: `uf`, `modalidade`, `data_abertura_proposta`, `data_encerramento_proposta`, `valor_estimado`, `status`.

### 4.2. Tabela `itens_licitacao` (Fase 1)

| Coluna SQL | Campo Drizzle | Tipo PostgreSQL | Restrições / Default | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `uuid` | `PK`, `DEFAULT gen_random_uuid()` | Identificador interno do item. |
| `licitacao_id` | `licitacaoId` | `uuid` | `NOT NULL`, `FK -> licitacoes.id ON DELETE CASCADE` | Licitação à qual o item pertence. |
| `numero_item` | `numeroItem` | `integer` | `NOT NULL` | Número sequencial do item no edital. |
| `descricao` | `descricao` | `text` | `NOT NULL` | Descrição detalhada do item ou serviço. |
| `quantidade` | `quantidade` | `numeric(18, 4)` | `NULL` | Quantidade licitada. |
| `unidade` | `unidade` | `text` | `NULL` | Unidade de medida (ex.: `UN`, `KG`, `MES`). |
| `valor_unitario_estimado` | `valorUnitarioEstimado` | `numeric(18, 4)` | `NULL` | Valor unitário estimado. |
| `valor_total` | `valorTotal` | `numeric(18, 2)` | `NULL` | Valor total estimado do item. |

**Constraints & Índices:** `UNIQUE (licitacao_id, numero_item)` e `B-tree (licitacao_id)`.

### 4.3. Tabela `filtros_salvos` (Fase 1)

| Coluna SQL | Campo Drizzle | Tipo PostgreSQL | Restrições / Default | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `uuid` | `PK`, `DEFAULT gen_random_uuid()` | Identificador do filtro salvo. |
| `organization_id` | `organizationId` | `text` | `NOT NULL`, `DEFAULT 'default-workspace'` | Workspace dono do filtro (multi-tenant ready). |
| `nome` | `nome` | `text` | `NOT NULL` | Rótulo definido pelo usuário (ex.: `TI - Pregões SP`). |
| `palavras_inclusao` | `palavrasInclusao` | `text[]` | `NOT NULL`, `DEFAULT '{}'` | Termos obrigatórios na busca. |
| `palavras_exclusao` | `palavrasExclusao` | `text[]` | `NOT NULL`, `DEFAULT '{}'` | Termos a excluir da busca. |
| `ufs` | `ufs` | `text[]` | `NOT NULL`, `DEFAULT '{}'` | Siglas de UF selecionadas. |
| `modalidades` | `modalidades` | `text[]` | `NOT NULL`, `DEFAULT '{}'` | Modalidades selecionadas. |
| `valor_min` | `valorMin` | `numeric(18, 2)` | `NULL` | Valor mínimo estimado (R$). |
| `valor_max` | `valorMax` | `numeric(18, 2)` | `NULL` | Valor máximo estimado (R$). |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Data de criação. |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Data de atualização. |

### 4.4. Enums e Tabelas da Fase 2 (Multi-tenant Ready)

#### Enums PostgreSQL (`pgEnum`)

- **`oportunidade_status`**: `'TRIAGEM' | 'ANALISE' | 'PROPOSTA' | 'DISPUTA' | 'GANHA' | 'PERDIDA' | 'DESCARTADA'`
- **`oportunidade_prioridade`**: `'BAIXA' | 'MEDIA' | 'ALTA'`
- **`oportunidade_evento_tipo`**: `'ABERTURA' | 'IMPUGNACAO' | 'ESCLARECIMENTO' | 'DISPUTA' | 'ENTREGA' | 'OUTRO'`
- **`documento_categoria`**: `'CERTIDAO_FEDERAL' | 'CERTIDAO_ESTADUAL' | 'CERTIDAO_MUNICIPAL' | 'FGTS' | 'TRABALHISTA' | 'BALANCO' | 'CONTRATO_SOCIAL' | 'ATESTADO_TECNICO' | 'PROCURACAO' | 'OUTRO'`
- **`oportunidade_documento_status`**: `'PENDENTE' | 'ANEXADO' | 'NAO_APLICAVEL'`

#### Tabela `oportunidades`

Pipeline/Kanban vinculado à tabela `licitacoes`.

| Coluna SQL | Campo Drizzle | Tipo PostgreSQL | Restrições / Default | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `uuid` | `PK`, `DEFAULT gen_random_uuid()` | Identificador da oportunidade. |
| `organization_id` | `organizationId` | `text` | `NOT NULL`, `DEFAULT 'default-workspace'` | Identificador do workspace/tenant. |
| `licitacao_id` | `licitacaoId` | `uuid` | `NOT NULL`, `FK -> licitacoes.id ON DELETE CASCADE` | Licitação vinculada. |
| `status` | `status` | `oportunidade_status` | `NOT NULL`, `DEFAULT 'TRIAGEM'` | Coluna atual do pipeline Kanban. |
| `favorito` | `favorito` | `boolean` | `NOT NULL`, `DEFAULT false` | Indica se a oportunidade está favoritada. |
| `prioridade` | `prioridade` | `oportunidade_prioridade` | `NOT NULL`, `DEFAULT 'MEDIA'` | Prioridade operacional. |
| `valor_proposta` | `valorProposta` | `numeric(18, 2)` | `NULL` | Valor da proposta da empresa (R$). |
| `motivo_perda` | `motivoPerda` | `text` | `NULL` | Motivo opcional quando movida para `PERDIDA` ou `DESCARTADA`. |
| `responsavel` | `responsavel` | `text` | `NULL` | Nome do responsável interno. |
| `ordem` | `ordem` | `integer` | `NOT NULL`, `DEFAULT 0` | Posição do card dentro da coluna do Kanban. |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Data de entrada no pipeline. |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Última atualização. |

**Constraints & Índices:**
- `UNIQUE (organization_id, licitacao_id)` — impede duplicar a mesma licitação no pipeline do mesmo workspace.
- `B-tree (organization_id, status, ordem)` — carregamento rápido e ordenado das colunas do Kanban.
- `B-tree (organization_id, favorito)` — filtro rápido por favoritos.

#### Tabela `oportunidade_notas`

| Coluna SQL | Campo Drizzle | Tipo PostgreSQL | Restrições / Default | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `uuid` | `PK`, `DEFAULT gen_random_uuid()` | Identificador da nota. |
| `oportunidade_id` | `oportunidadeId` | `uuid` | `NOT NULL`, `FK -> oportunidades.id ON DELETE CASCADE` | Oportunidade relacionada. |
| `autor` | `autor` | `text` | `NOT NULL`, `DEFAULT 'Equipe'` | Autor da anotação. |
| `conteudo` | `conteudo` | `text` | `NOT NULL` | Conteúdo textual da nota. |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Data de criação. |

**Índices:** `B-tree (oportunidade_id, created_at DESC)`.

#### Tabela `oportunidade_eventos`

Prazos e timeline operacional da oportunidade (alimenta a aba *Prazos* e `/agenda`).

| Coluna SQL | Campo Drizzle | Tipo PostgreSQL | Restrições / Default | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `uuid` | `PK`, `DEFAULT gen_random_uuid()` | Identificador do evento. |
| `oportunidade_id` | `oportunidadeId` | `uuid` | `NOT NULL`, `FK -> oportunidades.id ON DELETE CASCADE` | Oportunidade relacionada. |
| `titulo` | `titulo` | `text` | `NOT NULL` | Título curto do prazo/evento. |
| `tipo` | `tipo` | `oportunidade_evento_tipo` | `NOT NULL`, `DEFAULT 'OUTRO'` | Tipo do evento. |
| `data_hora` | `dataHora` | `timestamptz` | `NOT NULL` | Data e hora do compromisso/prazo. |
| `concluido` | `concluido` | `boolean` | `NOT NULL`, `DEFAULT false` | Indica se o evento foi concluído. |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Data de criação. |

**Índices:** `B-tree (oportunidade_id, data_hora)` e `B-tree (data_hora)`.

#### Tabela `documentos`

Cofre de Certidões e documentos de habilitação da empresa.

| Coluna SQL | Campo Drizzle | Tipo PostgreSQL | Restrições / Default | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `uuid` | `PK`, `DEFAULT gen_random_uuid()` | Identificador do documento. |
| `organization_id` | `organizationId` | `text` | `NOT NULL`, `DEFAULT 'default-workspace'` | Identificador do workspace/tenant. |
| `nome` | `nome` | `text` | `NOT NULL` | Nome amigável (ex.: `CND Federal RFB/PGFN`). |
| `categoria` | `categoria` | `documento_categoria` | `NOT NULL` | Categoria fiscal/jurídica/técnica. |
| `numero_documento` | `numeroDocumento` | `text` | `NULL` | Número/código de controle da certidão. |
| `orgao_emissor` | `orgaoEmissor` | `text` | `NULL` | Órgão emissor (ex.: `Receita Federal`, `Caixa`). |
| `data_emissao` | `dataEmissao` | `date` | `NULL` | Data de emissão (`YYYY-MM-DD`). |
| `data_validade` | `dataValidade` | `date` | `NULL` | Data de validade (`NULL` para documentos sem vencimento). |
| `arquivo_url` | `arquivoUrl` | `text` | `NOT NULL` | Chave/URI retornada pelo `StorageProvider` (ex.: `local://default-workspace/<uuid>-cnd.pdf`). |
| `mime_type` | `mimeType` | `text` | `NOT NULL` | MIME type validado no upload. |
| `tamanho_bytes` | `tamanhoBytes` | `integer` | `NOT NULL` | Tamanho do arquivo em bytes (máx. 15 MB). |
| `observacoes` | `observacoes` | `text` | `NULL` | Observações livres. |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Data de cadastro. |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Data da última atualização ou substituição de arquivo. |

**Índices:** `B-tree (organization_id, categoria)` e `B-tree (organization_id, data_validade)`.

#### Tabela `oportunidade_documentos`

Checklist vinculando documentos exigidos pelo edital ↔ Cofre de Certidões.

| Coluna SQL | Campo Drizzle | Tipo PostgreSQL | Restrições / Default | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `uuid` | `PK`, `DEFAULT gen_random_uuid()` | Identificador do item do checklist. |
| `oportunidade_id` | `oportunidadeId` | `uuid` | `NOT NULL`, `FK -> oportunidades.id ON DELETE CASCADE` | Oportunidade dona do checklist. |
| `documento_id` | `documentoId` | `uuid` | `NULL`, `FK -> documentos.id ON DELETE SET NULL` | Certidão vinculada do Cofre (quando anexada). |
| `nome_exigido` | `nomeExigido` | `text` | `NOT NULL` | Nome do documento exigido pelo edital. |
| `obrigatorio` | `obrigatorio` | `boolean` | `NOT NULL`, `DEFAULT true` | Se o item é obrigatório para habilitação. |
| `status` | `status` | `oportunidade_documento_status` | `NOT NULL`, `DEFAULT 'PENDENTE'` | Estado do requisito (`PENDENTE`, `ANEXADO`, `NAO_APLICAVEL`). |
| `created_at` | `createdAt` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Data de criação. |
| `updated_at` | `updatedAt` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Data de atualização. |

**Índices:** `B-tree (oportunidade_id)` e `B-tree (documento_id)`.

---

## 5. Serviço de Ingestão PNCP (`src/lib/pncp/sync.ts`) — Fase 1

### 5.1. Endpoints Oficiais Consumidos
1. **Listagem de contratações com proposta em aberto:**
   - `GET https://pncp.gov.br/api/consulta/v1/contratacoes/proposta`
   - Obrigatórios: `dataFinal` (`AAAAMMDD`, padrão hoje + 90 dias), `codigoModalidadeContratacao`, `pagina` (inicia em `1`).
   - Opcionais: `tamanhoPagina` (padrão `50`), `uf`, `cnpj`.
   - Modalidades padrão: `6` (Pregão Eletrônico), `4` (Concorrência Eletrônica), `8` (Dispensa), `5` (Concorrência Presencial), `7` (Pregão Presencial), `1` (Leilão Eletrônico), `2` (Diálogo Competitivo), `3` (Concurso), `9` (Inexigibilidade).
2. **Itens de uma contratação:**
   - `GET https://pncp.gov.br/api/pncp/v1/orgaos/{cnpj}/compras/{ano}/{sequencial}/itens`
   - Extração por campos ou parsing de `numeroControlePNCP` (`CNPJ-1-SEQUENCIAL/ANO`).
   - Estratégia híbrida: *on-demand* com cache em `itens_licitacao` ao abrir `/licitacoes/[id]` + flag opcional `--with-items` no script CLI.

### 5.2. Resiliência, Rate Limit e Idempotência
- **Paginação segura:** encerra em `204 No Content`, `data.length === 0`, `pagina >= totalPaginas` ou `maxPages`.
- **Retry com backoff exponencial + jitter:** até 5 tentativas em `429`, `5xx`, timeouts e erros transitórios de rede, respeitando `Retry-After`.
- **Rate limit educado:** `PNCP_RATE_LIMIT_MS` (padrão `400ms`), concorrência sequencial (`1` worker).
- **Idempotência:** upsert em lote por `numeroControlePNCP` via `onConflictDoUpdate`.
- **Modos de execução:** CLI (`npx tsx scripts/sync-pncp.ts --uf=SP --modalidades=6,8 --max-pages=10 --with-items`) e HTTP protegido (`POST /api/sync/pncp` com `Authorization: Bearer <SYNC_SECRET>`).

---

## 6. Regras de Negócio — Fase 2

### 6.1. Favoritar e Enviar para o Kanban
- Ao clicar em **Favoritar** em uma licitação sem registro em `oportunidades`, cria-se automaticamente o registro com `status = 'TRIAGEM'`, `favorito = true`, `prioridade = 'MEDIA'` e `ordem` no topo/final da coluna.
- Ao clicar em **Enviar para Kanban**, permite criar diretamente em `TRIAGEM` (ou escolher coluna inicial); se já existir para `(organizationId, licitacaoId)`, exibe a coluna atual e oferece atalho direto para `/kanban`.
- Operação idempotente respeitando `UNIQUE (organization_id, licitacao_id)`.

### 6.2. Movimentação de Cards no Kanban (Transação Atômica + Optimistic UI)
- `POST /api/oportunidades/reorder` recebe a atualização da coluna de origem/destino e a lista ordenada de `{ id, ordem }` (além de `status` e `motivoPerda` opcional).
- Toda a atualização roda dentro de `db.transaction()` para garantir consistência de `status` e `ordem` sem colisões.
- O frontend aplica **optimistic update** imediato no arraste com `@dnd-kit/core`; em caso de erro HTTP/rede, reverte para o estado anterior e exibe toast de erro.
- Quando o card é movido para `PERDIDA` ou `DESCARTADA`, abre-se um diálogo rápido com campo opcional de **`motivoPerda`** (também editável na aba *Resumo* do Drawer).

### 6.3. Regra de Status de Vencimento de Documentos (`src/lib/documentos/status.ts`)
Helper **puro** (sem I/O, recebendo `dataValidade` e `referencia = new Date()` em base de data local/UTC normalizada por dia civil):

| Condição | Status retornado | Cor / Badge | Conta no badge do menu? |
| :--- | :--- | :--- | :--- |
| `dataValidade` é `null` / vazia | `SEM_VALIDADE` | Cinza / Neutro | Não |
| `dataValidade < hoje` | `VENCIDO` | Vermelho | **Sim** |
| `diasRestantes <= 7` | `CRITICO` | Laranja / Vermelho | **Sim** |
| `diasRestantes <= 30` | `ATENCAO` | Amarelo / Âmbar | Não (entra no card "Vencendo em 30 dias") |
| `diasRestantes > 30` | `VALIDO` | Verde | Não |

- O badge numérico exibido na Navbar/Sidebar conta documentos com status **`VENCIDO` ou `CRITICO`** (vencendo em até 7 dias).
- No Cofre (`/documentos`), o card **"Vencendo em 30 dias"** soma **`CRITICO` + `ATENCAO`** (0 a 30 dias).

### 6.4. Upload, Validação e Storage Desacoplado (`src/lib/storage.ts`)
- **Tipos permitidos:** `PDF`, `PNG`, `JPG/JPEG`, `DOC`, `DOCX`, `ZIP` (validados por extensão **e** MIME type).
- **Tamanho máximo:** `15 MB` (`15 * 1024 * 1024` bytes).
- **Sanitização do nome:** remove acentos/caracteres especiais, espaços e sequências de path traversal (`..`, `/`, `\`), prefixando com UUID para evitar colisão e sobrescrita acidental.
- **Interface `StorageProvider`:**
  ```ts
  export interface StorageUploadInput {
    organizationId: string;
    fileName: string;
    mimeType: string;
    buffer: Buffer;
  }

  export interface StorageProvider {
    upload(input: StorageUploadInput): Promise<{ key: string; url: string }>;
    getStream(key: string): Promise<{ stream: NodeJS.ReadableStream; size?: number }>;
    delete(key: string): Promise<void>;
  }
  ```
- **Adapter padrão (dev):** `LocalDiskStorageProvider` salvando em `LOCAL_UPLOAD_DIR` (padrão `./uploads`, fora de `public/` e no `.gitignore`), com entrega segura via `GET /api/documentos/[id]/download` (`Content-Disposition: attachment` e `X-Content-Type-Options: nosniff`).
- **Evolução:** para usar Supabase Storage ou S3, basta adicionar novo adapter implementando `StorageProvider` e selecionar via `STORAGE_DRIVER`.
- **Substituição de versão:** ao enviar novo arquivo em um documento existente (`PUT /api/documentos/[id]`), salva o novo arquivo, atualiza metadados (`arquivoUrl`, `mimeType`, `tamanhoBytes`, `dataEmissao`, `dataValidade`, `updatedAt`) e remove o arquivo anterior do storage.

---

## 7. Interface Web & Experiência de Uso

### 7.1. Navegação Global (Navbar / Sidebar Atualizada)
- Links principais: **Busca** (`/`), **Kanban** (`/kanban`), **Documentos** (`/documentos`), **Agenda** (`/agenda`).
- Item **Documentos** exibe **badge numérico** vermelho/laranja sempre que houver certidões com status `VENCIDO` ou `CRITICO` (<= 7 dias), atualizado após mutations em `/documentos` via revalidação do layout server-side (`revalidatePath`).

### 7.2. Página Principal (`/`) e Detalhes (`/licitacoes/[id]`) — Fase 1 + integração Fase 2
- **Fase 1:** barra de busca por palavras-chave (inclusão + exclusão / sintaxe `-termo`), ordenação, botão **"Salvar filtro"**, sidebar de filtros (Filtros Salvos, UF, Modalidade, Data de abertura, Faixa de valor), cards limpos com prazo restante em destaque e `/licitacoes/[id]` com itens sob demanda.
- **Integração Fase 2:**
  - Botão de **Favoritar** (estrela) e botão **"Salvar / Enviar para Kanban"** em cada card de `/` e no cabeçalho de `/licitacoes/[id]`.
  - Quando a licitação já existe em `oportunidades`, o botão mostra um badge com o nome da coluna atual (ex.: `No Kanban · Análise`) com link direto para `/kanban?open=<oportunidadeId>`.

### 7.3. Página `/kanban` (Pipeline de Oportunidades)
- **Filtros no topo:** busca rápida (órgão/objeto), toggle *Apenas favoritos*, seletor de *Prioridade*, seletor de *UF* e alternância para visualizar *Descartadas* em gaveta/aba.
- **Colunas drag-and-drop (`@dnd-kit/core`):** `Triagem`, `Análise`, `Proposta`, `Disputa`, `Ganha`, `Perdida` (com contador de cards e soma de valores por coluna).
- **Cards do Kanban:** órgão, UF, resumo do objeto (2 linhas), valor estimado (ou proposta definida), badge de prioridade, indicador de favorito e contagem regressiva para abertura.
- **Modal opcional de motivo:** acionado ao soltar um card em `PERDIDA` ou `DESCARTADA`.
- **Drawer/Modal de Gestão** (ao clicar em um card):
  - **Aba Resumo:** edição de `status`, `prioridade`, `responsavel`, `valorProposta`, `favorito`, `motivoPerda` e link para `/licitacoes/[id]` / edital oficial.
  - **Aba Notas:** feed cronológico de `oportunidade_notas` + formulário de nova nota e remoção.
  - **Aba Checklist de Documentos:** lista de `oportunidade_documentos` com indicador de progresso (`X/Y prontos`), criação de novo requisito, seleção de certidão existente do **Cofre de Documentos** (exibindo o badge de validade atual da certidão!), alteração de status (`PENDENTE` / `ANEXADO` / `NAO_APLICAVEL`) e remoção.
  - **Aba Prazos:** timeline de `oportunidade_eventos` (incluindo referência à `dataAberturaProposta` da licitação), criação de evento, toggle de concluído e remoção.

### 7.4. Página `/documentos` (Cofre de Certidões)
- **4 cards de resumo no topo:** *Total*, *Válidos*, *Vencendo em 30 dias* (`CRITICO` + `ATENCAO`) e *Vencidos*.
- **Filtros:** busca por nome/órgão/número, select de *Categoria* e select de *Status de validade*.
- **Tabela:** nome, categoria, número/órgão emissor, emissão, validade, **badge colorido de status** (com dias restantes/atraso), tamanho do arquivo e ações (*Download*, *Substituir / Editar*, *Excluir*).
- **Modal "Novo Documento" / "Substituir Versão":** formulário com **React Hook Form + Zod**, upload de arquivo drag-and-drop/input validado no client e server.

### 7.5. Página `/agenda`
- **Alternância de visão:** *Lista Cronológica* (padrão) e *Calendário Mensal* simples (navegação por mês).
- **Fontes consolidadas:**
  - `dataAberturaProposta` das oportunidades ativas (excluindo `PERDIDA`, `DESCARTADA` e `GANHA`, com filtro opcional para incluir encerradas).
  - Todos os registros de `oportunidade_eventos`.
- Cada item exibe tipo (badge colorido), data/hora `pt-BR`, título, órgão/UF, status de conclusão (para eventos) e link direto para abrir a oportunidade no `/kanban`.

---

## 8. Endpoints Internos da Aplicação

### Fase 1
| Método & Rota | Descrição |
| :--- | :--- |
| `GET /api/licitacoes` | Busca paginada com filtros e status do Kanban (se existir oportunidade). |
| `POST /api/licitacoes/[id]/itens/sync` | Sincroniza itens da licitação na API do PNCP e atualiza `itens_licitacao`. |
| `GET /api/filtros-salvos` | Lista os filtros salvos do workspace. |
| `POST /api/filtros-salvos` | Cria novo filtro salvo (Zod). |
| `DELETE /api/filtros-salvos/[id]` | Remove filtro salvo. |
| `POST /api/sync/pncp` | Dispara sincronização PNCP (Bearer `SYNC_SECRET`). |

### Fase 2
| Método & Rota | Descrição |
| :--- | :--- |
| `GET /api/oportunidades` | Lista oportunidades com dados da licitação e filtros (`q`, `favorito`, `prioridade`, `uf`, `status`). |
| `POST /api/oportunidades` | Cria ou retorna oportunidade para `(organizationId, licitacaoId)`; suporta `favorito` e `status` inicial. |
| `POST /api/oportunidades/reorder` | Move/reordena cards no Kanban em transação atômica (`db.transaction`) e aceita `motivoPerda`. |
| `GET /api/oportunidades/[id]` | Retorna oportunidade completa com licitação, notas, eventos e checklist (incluindo validade das certidões). |
| `PATCH /api/oportunidades/[id]` | Atualiza campos da oportunidade (`status`, `favorito`, `prioridade`, `valorProposta`, `responsavel`, `motivoPerda`). |
| `DELETE /api/oportunidades/[id]` | Remove oportunidade do pipeline. |
| `POST /api/oportunidades/[id]/notas` | Adiciona nota à oportunidade. |
| `DELETE /api/oportunidades/[id]/notas/[notaId]` | Remove nota. |
| `POST /api/oportunidades/[id]/eventos` | Cria prazo/evento em `oportunidade_eventos`. |
| `PATCH /api/oportunidades/[id]/eventos/[eventoId]` | Atualiza evento (ex.: marcar `concluido`). |
| `DELETE /api/oportunidades/[id]/eventos/[eventoId]` | Remove evento. |
| `POST /api/oportunidades/[id]/documentos` | Adiciona item ao checklist (`oportunidade_documentos`), opcionalmente já vinculado a um `documentoId`. |
| `PATCH /api/oportunidades/[id]/documentos/[itemId]` | Vincula/desvincula certidão do Cofre, altera `status`, `nomeExigido` ou `obrigatorio`. |
| `DELETE /api/oportunidades/[id]/documentos/[itemId]` | Remove item do checklist. |
| `GET /api/documentos` | Lista documentos do Cofre com resumo (`total`, `validos`, `vencendo30d`, `vencidos`, `alertasMenu`) e filtros. |
| `POST /api/documentos` | Upload `multipart/form-data` com validação (MIME/extensão/15MB), sanitização e criação no banco. |
| `PUT /api/documentos/[id]` | Edita metadados e/ou substitui o arquivo (nova versão) via `StorageProvider`. |
| `DELETE /api/documentos/[id]` | Remove documento do banco e do storage. |
| `GET /api/documentos/[id]/download` | Faz streaming seguro do arquivo do storage com headers corretos. |
| `GET /api/agenda` | Lista eventos consolidados (`dataAberturaProposta` + `oportunidade_eventos`) por intervalo de datas. |

---

## 9. Plano de Arquivos Completo (Fase 1 + Fase 2)

```text
Licitahelper/
├── SPEC.md
├── package.json
├── tsconfig.json
├── next.config.ts
├── drizzle.config.ts
├── docker-compose.yml
├── .env.example
├── .gitignore                             # Inclui /uploads e .env
├── components.json
├── uploads/                               # Gerado em dev (ignorado no git)
├── scripts/
│   ├── sync-pncp.ts                       # [Fase 1] CLI de ingestão PNCP
│   └── boletim.ts                         # CLI de geração de boletim
└── src/
    ├── db/
    │   ├── index.ts
    │   ├── schema.ts                      # [Fase 1 + 2] Tabelas, enums e relações Drizzle
    │   └── migrations/                    # Gerado pelo drizzle-kit
    ├── lib/
    │   ├── utils.ts
    │   ├── tenant.ts                      # [Fase 2] DEFAULT_ORGANIZATION_ID e helper getOrganizationId()
    │   ├── storage.ts                     # [Fase 2] Interface StorageProvider + LocalDiskStorageProvider
    │   ├── constants/
    │   │   ├── pncp.ts                    # [Fase 1] UFs e modalidades PNCP
    │   │   └── gestao.ts                  # [Fase 2] Labels/cores de status Kanban, prioridades, categorias e eventos
    │   ├── pncp/                          # [Fase 1]
    │   │   ├── types.ts
    │   │   ├── client.ts
    │   │   ├── mapper.ts
    │   │   ├── sync.ts
    │   │   └── sync-items.ts
    │   ├── licitacoes/                    # [Fase 1]
    │   │   ├── search-params.ts
    │   │   ├── queries.ts
    │   │   └── format.ts
    │   ├── oportunidades/                 # [Fase 2]
    │   │   ├── queries.ts
    │   │   └── validation.ts              # Schemas Zod para oportunidades, reorder, notas, eventos e checklist
    │   ├── documentos/                    # [Fase 2]
    │   │   ├── status.ts                  # Helper puro calcularStatusDocumento()
    │   │   ├── queries.ts                 # Listagem, contadores e alerta do menu
    │   │   └── validation.ts              # Schemas Zod + validação de MIME/extensão/tamanho (15MB)
    │   └── agenda/                        # [Fase 2]
    │       └── queries.ts                 # Consolidação de dataAberturaProposta + oportunidade_eventos
    ├── app/
    │   ├── layout.tsx                     # App Shell com Navbar/Sidebar e badge de certidões
    │   ├── globals.css
    │   ├── page.tsx                       # [Fase 1 + botão Kanban] Busca de licitações
    │   ├── loading.tsx
    │   ├── licitacoes/[id]/
    │   │   ├── page.tsx                   # [Fase 1 + botão Kanban] Detalhes e itens
    │   │   ├── loading.tsx
    │   │   └── not-found.tsx
    │   ├── kanban/                        # [Fase 2]
    │   │   └── page.tsx
    │   ├── documentos/                    # [Fase 2]
    │   │   └── page.tsx
    │   ├── agenda/                        # [Fase 2]
    │   │   └── page.tsx
    │   └── api/
    │       ├── licitacoes/
    │       │   ├── route.ts
    │       │   └── [id]/itens/sync/route.ts
    │       ├── filtros-salvos/
    │       │   ├── route.ts
    │       │   └── [id]/route.ts
    │       ├── sync/pncp/route.ts
    │       ├── oportunidades/             # [Fase 2]
    │       │   ├── route.ts
    │       │   ├── reorder/route.ts
    │       │   └── [id]/
    │       │       ├── route.ts
    │       │       ├── notas/
    │       │       │   ├── route.ts
    │       │       │   └── [notaId]/route.ts
    │       │       ├── eventos/
    │       │       │   ├── route.ts
    │       │       │   └── [eventoId]/route.ts
    │       │       └── documentos/
    │       │           ├── route.ts
    │       │           └── [itemId]/route.ts
    │       ├── documentos/                # [Fase 2]
    │       │   ├── route.ts
    │       │   └── [id]/
    │       │       ├── route.ts
    │       │       └── download/route.ts
    │       └── agenda/                    # [Fase 2]
    │           └── route.ts
    └── components/
        ├── layout/                        # [Fase 2]
        │   ├── app-shell.tsx              # Navbar / Sidebar com links e badge de certidões
        │   └── doc-alert-badge.tsx
        ├── ui/                            # Componentes shadcn/ui
        │   ├── badge.tsx
        │   ├── button.tsx
        │   ├── card.tsx
        │   ├── checkbox.tsx
        │   ├── dialog.tsx
        │   ├── input.tsx
        │   ├── label.tsx                  # [Fase 2]
        │   ├── scroll-area.tsx
        │   ├── select.tsx
        │   ├── separator.tsx
        │   ├── sheet.tsx
        │   ├── skeleton.tsx
        │   ├── table.tsx
        │   ├── tabs.tsx                   # [Fase 2]
        │   └── textarea.tsx               # [Fase 2]
        ├── licitacoes/                    # [Fase 1 + ação Kanban]
        │   ├── search-header.tsx
        │   ├── filter-sidebar.tsx
        │   ├── saved-filters-section.tsx
        │   ├── save-filter-dialog.tsx
        │   ├── licitacao-card.tsx
        │   ├── deadline-badge.tsx
        │   ├── pagination.tsx
        │   ├── itens-table.tsx
        │   ├── copy-pncp-button.tsx
        │   └── kanban-action-button.tsx   # [Fase 2] Favoritar / Enviar para Kanban
        ├── kanban/                        # [Fase 2]
        │   ├── kanban-board.tsx           # Board @dnd-kit/core com optimistic UI
        │   ├── kanban-column.tsx
        │   ├── kanban-card.tsx
        │   ├── kanban-filters.tsx
        │   ├── lost-reason-dialog.tsx     # Motivo opcional para PERDIDA/DESCARTADA
        │   ├── oportunidade-drawer.tsx    # Drawer com abas Resumo, Notas, Checklist, Prazos
        │   ├── notas-tab.tsx
        │   ├── checklist-tab.tsx
        │   └── prazos-tab.tsx
        ├── documentos/                    # [Fase 2]
        │   ├── documentos-view.tsx        # Cards de resumo + filtros + tabela
        │   ├── documento-status-badge.tsx # Badge baseado em status.ts
        │   └── documento-form-dialog.tsx  # Modal Novo/Editar/Substituir (Zod + RHF)
        └── agenda/                        # [Fase 2]
            └── agenda-view.tsx            # Lista cronológica + calendário mensal simples
```

---

## 10. Variáveis de Ambiente

```env
# Conexão PostgreSQL (Next.js, Drizzle Kit e ingestão PNCP)
DATABASE_URL="postgresql://licitacao:licitacao@localhost:5432/licitahelper"

# Token Bearer para proteger POST /api/sync/pncp
SYNC_SECRET="troque-por-um-segredo-forte"

# Intervalo mínimo (ms) entre chamadas à API pública do PNCP
PNCP_RATE_LIMIT_MS="400"

# Storage de documentos (local em dev; extensível para s3/supabase)
STORAGE_DRIVER="local"
LOCAL_UPLOAD_DIR="./uploads"
```

---

## 11. Plano de Execução Incremental & Critérios de Aceite

### Sequência Incremental de Implementação
1. **Fundação & Banco (Fase 1 + Schema Fase 2):** inicializar Next.js (App Router, TS, Tailwind, shadcn/ui), Drizzle ORM, `docker-compose.yml`, schema completo (`licitacoes`, `itens_licitacao`, `filtros_salvos` + enums e tabelas da Fase 2), `src/lib/tenant.ts`, `src/lib/storage.ts` e `src/lib/documentos/status.ts`.
2. **Ingestão PNCP & Busca (Fase 1):** `src/lib/pncp/*`, `scripts/sync-pncp.ts`, endpoints de busca/filtros salvos/itens, páginas `/` e `/licitacoes/[id]`.
3. **App Shell & Pipeline Kanban (Fase 2):** Navbar/Sidebar com badge de certidões, `kanban-action-button.tsx`, endpoints de oportunidades/reorder/notas/eventos/checklist e página `/kanban` com `@dnd-kit/core` e Drawer de gestão.
4. **Cofre de Certidões (Fase 2):** endpoints `/api/documentos*` (upload, substituição, download seguro), página `/documentos` com cards de resumo e modal Zod + React Hook Form.
5. **Agenda & Validação Final (Fase 2):** `/api/agenda`, página `/agenda` (lista cronológica + calendário mensal simples), `tsc --noEmit`, `next build` e teste dos fluxos de aceite.

### Critérios de Aceite — Fase 1
- [ ] Banco PostgreSQL com migrations aplicadas (`pg_trgm` e `unaccent`).
- [ ] `npx tsx scripts/sync-pncp.ts --uf=SP --modalidades=6 --max-pages=2` popula `licitacoes` sem duplicar registros em execuções repetidas.
- [ ] Busca por palavras-chave (inclusão e exclusão / `-termo`), filtros laterais na URL e filtros salvos persistidos.
- [ ] Cards com prazo restante colorido, link oficial e página `/licitacoes/[id]` carregando/cacheando itens.

### Critérios de Aceite — Fase 2
- [ ] `tsc --noEmit` e `next build` executam sem erros.
- [ ] Salvar/favoritar uma licitação da busca (`/`) ou de `/licitacoes/[id]` cria o card no Kanban em `TRIAGEM` e atualiza o indicador da coluna.
- [ ] Arrastar cards entre colunas no `/kanban` persiste `status` e `ordem` em transação após recarregar a página (com optimistic UI e `motivoPerda` opcional para `PERDIDA`/`DESCARTADA`).
- [ ] Cadastrar 3 certidões de teste em `/documentos` (uma vencida, uma vencendo em 10 dias e uma válida > 30 dias) exibe badges corretos (`VENCIDO`, `ATENCAO`, `VALIDO`) e o contador no menu reflete apenas `VENCIDO` + `CRITICO` (<= 7 dias).
- [ ] Vincular uma certidão do Cofre ao checklist de uma oportunidade no Drawer do Kanban exibe o status e a validade da certidão vinculada.
- [ ] `/agenda` consolida corretamente `dataAberturaProposta` das oportunidades ativas + eventos cadastrados em `oportunidade_eventos`.
- [x] Sem seed nem dado de exemplo: banco vazio até a primeira varredura PNCP ou cadastro manual.

---

## 12. Roadmap Futuro

### Fase 3 — Inteligência, IA e Diferenciais

#### Novas Tabelas (multi-tenant ready com `organization_id`)
- **`perfil_empresa`**: `id`, `organization_id` (`unique`), `razao_social`, `cnpj`, `uf_base`, `municipio_base`, `palavras_atuacao` (`text[]`), `palavras_exclusao` (`text[]`), `ufs_atendidas` (`text[]`), `modalidades_preferidas` (`text[]`), `valor_minimo` (`numeric`), `valor_maximo` (`numeric`), `resumo_capacidade` (`text`), `updated_at`.
- **`analises_edital`** (cache de IA): `id`, `licitacao_id` (FK cascade), `fonte` (`'PDF_UPLOAD' | 'PNCP_ANEXO' | 'OBJETO_PNCP'`), `arquivo_nome`, `resumo_executivo`, `veredito` (`'PARTICIPAR' | 'AVALIAR' | 'EVITAR'`), `score_ia` (0–100), `justificativa_score`, `exigencias_habilitacao` (`jsonb`), `prazos_criticos` (`jsonb`), `armadilhas_riscos` (`jsonb`), `itens_extraidos` (`jsonb`), `created_at`.

#### Recursos de Inteligência & IA
- **Score Go/No-Go determinístico (`src/lib/inteligencia/score.ts`):** 0–100 sem custo de API cruzando licitação + `perfil_empresa` + saúde do Cofre: palavras de atuação (+35) / exclusão (-40), UF (+20), faixa de valor (+20), prazo hábil até abertura (> 5d = +15, 2–5d = +8, < 2d = 0) e certidões no Cofre (+10 se nenhuma vencida + alerta visual se houver vencida/crítica). Exibido em `/`, `/kanban` e `/licitacoes/[id]`.
- **Leitor de Edital com IA (`src/lib/ai/analisarEdital.ts`):** usa `@google/genai` (server-side, `GEMINI_API_KEY`, `GEMINI_MODEL` com fallback `gemini-2.5-flash`), upload PDF ≤ 20 MB ou anexos/dados públicos do PNCP, JSON validado com Zod e cache em `analises_edital`. Ações 1-clique para enviar exigências ao Checklist (cruzando automaticamente com certidões do Cofre) e prazos à Agenda. Degradação amigável caso `GEMINI_API_KEY` não esteja configurada.
- **Busca inteligente por sinônimos (`src/lib/ai/expandirBusca.ts`):** toggle na barra de busca de `/` com cache em memória (TTL 1h).
- **Radar de PCA (`/radar`):** consome `GET https://pncp.gov.br/api/consulta/v1/pca/usuario` com cache, timeout curto e filtros por ano/UF/termo.

### Fase 4 — Notificações, Automação e Monitoramento

#### Novas Tabelas
- **`alertas_regras`**: `id`, `organization_id`, `nome`, `ativo`, `palavras_inclusao` (`text[]`), `palavras_exclusao` (`text[]`), `ufs` (`text[]`), `modalidades` (`text[]`), `valor_min`, `valor_max`, `score_minimo`, `canais` (`text[]`: `'IN_APP' | 'EMAIL' | 'TELEGRAM' | 'WEBHOOK'`), `ultimo_disparo_at`, `created_at`, `updated_at`.
- **`notificacoes`**: `id`, `organization_id`, `tipo` (`'NOVA_LICITACAO' | 'ALTERACAO_EDITAL' | 'CERTIDAO_VENCIMENTO' | 'PRAZO_PROXIMO' | 'SYNC'`), `titulo`, `mensagem`, `link_interno`, `licitacao_id` (nullable), `lida` (default `false`), `chave_dedup` (`unique`), `created_at`.
- **`execucoes_sync`**: `id`, `tipo` (`'MANUAL' | 'CRON'`), `status` (`'OK' | 'PARCIAL' | 'ERRO'`), `novas_licitacoes`, `licitacoes_atualizadas`, `alertas_gerados`, `erro_detalhe`, `iniciado_at`, `finalizado_at`.

#### Camada de Notificações (`src/lib/notifications/`)
Interface `NotificationChannel` com 4 adapters: `inApp.ts` (`chaveDedup`), `telegram.ts` (Bot API), `email.ts` (Resend API com fallback de log em dev) e `webhook.ts` (`POST` JSON assinado com secret para WhatsApp/Evolution/n8n/Make).

#### Motor de Monitoramento & Cron (`src/lib/monitoramento/runMonitor.ts` e `/api/cron/sync`)
Protegido por `Authorization: Bearer ${CRON_SECRET}` (e disparo manual pela UI via `/api/monitoramento`). Executa em ordem com captura de erro por etapa: sync incremental PNCP, detecção de alterações em licitações do Kanban, avaliação de `alertas_regras` ativas (respeitando `scoreMinimo`), certidões vencidas/críticas (1x/dia/doc), prazos nas próximas 48h e registro em `execucoes_sync`.

#### Novas Telas & Navegação
- Header atualizado: `Busca` · `Kanban` · `Documentos` (badge) · `Agenda` · `Radar` · `Alertas` + ícone de **Sininho** com popover de notificações e *"Marcar todas como lidas"*.
- `/alertas` com 3 abas: *Regras de Alerta*, *Monitoramento & Logs* (status dos canais + *"Executar verificação agora"*) e *Perfil da Empresa*.
- Seção/aba **Análise IA** em `/licitacoes/[id]` e no Drawer do Kanban.

#### Plano de Execução (4 Sub-etapas)
1. **Banco + Perfil da Empresa:** enums, 5 novas tabelas, migration e `/api/perfil-empresa`.
2. **IA / Leitor de Edital + Score Go/No-Go + Busca Inteligente + Radar PCA.**
3. **Motor de Alertas, Canais de Notificação, Cron e Monitoramento.**
4. **Telas (`/alertas`, `/radar`, Sininho, Análise IA, Score Badge) e Verificação E2E.**

#### Novas Variáveis de Ambiente
`GEMINI_API_KEY`, `GEMINI_MODEL`, `CRON_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_TO`, `ALERT_WEBHOOK_URL`, `ALERT_WEBHOOK_SECRET`.

### Roadmap Futuro (Fase 5)
- Autenticação multiusuário / SSO substituindo `DEFAULT_ORGANIZATION_ID` pela sessão real.
- Storage em nuvem (Supabase Storage / AWS S3) implementando `StorageProvider`.
- Embeddings semânticos com `pgvector` e precificação histórica com resultados homologados.
