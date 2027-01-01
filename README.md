# Licitahelper

Portal pessoal de inteligência de licitações da PrimeUp: varre o PNCP
(Portal Nacional de Contratações Públicas), tria pelas regras reais da
PrimeUp e entrega boletim, Kanban, agenda, cofre de certidões e alertas.

Roda **local no seu computador** e também **online na Cloudflare**
(https://licitahelper.manochaos.workers.dev), protegido por senha
(`APP_PASSWORD`). Sem a senha configurada, a versão online fica bloqueada.

## Como rodar no seu PC (Windows)

Pré-requisito: Node.js 20 ou mais novo instalado (https://nodejs.org).

Abra o PowerShell na pasta do projeto e rode **um comando por vez**
(o PowerShell antigo não aceita `&&`):

```powershell
npm install
```

```powershell
copy .env.example .env
```

O `.env.example` já vem configurado para uso local com PGlite
(banco embutido na pasta `.pglite`, sem instalar PostgreSQL).
Não precisa editar nada para começar.

```powershell
npm run db:migrate
```

Isso cria as tabelas. O banco começa **vazio, sem dado inventado** —
o perfil da PrimeUp é criado automaticamente na primeira abertura.

```powershell
npm run sync:pncp -- --dias=3
```

Primeira varredura real do PNCP (últimos 3 dias, todas as modalidades
relevantes, paginação até o fim). Pode levar alguns minutos.

```powershell
npm run boletim -- --sem-sync
```

Gera o boletim com a triagem PrimeUp sobre o que a varredura trouxe.

```powershell
npm run dev
```

Abre o app. Acesse http://localhost:3000 no navegador.

## Rotina de uso

| Comando | O que faz |
| --- | --- |
| `npm run sync:pncp` | Varredura incremental: continua do checkpoint da última varredura completa (com sobreposição de 2 dias), publicação + atualização, todas as modalidades relevantes |
| `npm run sync:pncp -- --dias=7` | Varredura dos últimos 7 dias, ignorando o checkpoint |
| `npm run sync:pncp -- --inicio=2026-12-01 --fim=2026-12-31` | Janela explícita de datas |
| `npm run sync:pncp -- --modalidades=6,8 --uf=SP` | Só pregão eletrônico e dispensa, só SP |
| `npm run boletim` | Varredura + boletim manual com a triagem PrimeUp |
| `npm run boletim -- --sem-sync` | Boletim só com a base local |
| `npm run dev` | Sobe o app em http://localhost:3000 |
| `npm test` | Testes (triagem, janela/checkpoint, integração sem rede) |
| `npm run typecheck` | Conferência de tipos |
| `npm run build` | Build de produção |

A saúde da varredura (última execução, janela, cobertura completa ou
parcial e checkpoint por modalidade) aparece em **Configurações** no app
e no endpoint `GET /api/sync/saude`.

## Como a triagem decide

Regras em `src/lib/inteligencia/triagem.ts`, sempre com o motivo visível
no boletim ("Entrou porque: ..."):

- **Prioridade:** RASP e Atlassian/Jira/Confluence.
- **Atlassian** abaixo de R$ 500 mil é ignorado sem alerta; sem valor
  divulgado, entra com aviso para conferir o piso.
- **IBM** só Guardium, Watson, Watsonx e Rational.
- **Fora:** conta vinculada, helpdesk/suporte ao usuário, SOC/MSS,
  ME/EPP exclusiva, GitLab isolado (só via plugin do Jira), Snyk, Elastic,
  Tenable, Varonis, LambdaTest, HashiCorp Vault, Dynatrace (por ora),
  Bitbucket, Sourcetree, Statuspage, exigência de ISO 27001 e hardware.
- **Serviços contam:** DevOps, AppSec, QAOps/testes, Agility/Engenharia
  de Software, SecOps, consultoria, alocação, fábrica de software/testes,
  SAST/DAST/SCA, DevSecOps, ITSM/ESM.
- Boletim só traz item **novo** (nunca enviado), com prazo aberto,
  ordenado por relevância e prazo.

Modalidades varridas por padrão: pregão eletrônico/presencial,
concorrência eletrônica/presencial, dispensa, inexigibilidade, diálogo
competitivo, manifestação de interesse, pré-qualificação e credenciamento.
Leilão (alienação de bens) e concurso ficam fora do padrão.

## Sem dados de exemplo

Não existe seed nem dado inventado no portal: o banco começa vazio e só
a varredura PNCP (e o que você cadastra) popula as telas. A migração
`migrations-d1/0002_limpeza_exemplos.sql` apaga os registros de exemplo
que o seed antigo tinha deixado no D1 de produção; ela roda junto do
próximo deploy com `npm run db:migrate:d1`.

## Estado e próximos passos

Implementado: busca/filtros, Kanban, documentos, agenda, radar PCA,
alertas, boletins com triagem PrimeUp, varredura PNCP confiável com
checkpoint/cobertura, análise de edital e perguntas com IA (precisa de
`GEMINI_API_KEY` no `.env`), central de chat do pregoeiro (captura
automática ainda não ligada).

Próximos passos planejados: validação do Kanban/documentos com uso real,
IA de edital validada com casos conhecidos, chat do pregoeiro com fonte
real e **multi-fonte** (ver abaixo).

## Produção (Cloudflare, plano Free)

- URL: https://licitahelper.manochaos.workers.dev — entra com a senha
  definida no segredo `APP_PASSWORD` do Worker.
- Stack: Next.js via OpenNext em Workers, banco D1 (`licitahelper-db`),
  cofre de documentos fatiado no próprio D1 (R2 não habilitado).
- Cron: boletins 09h/13h/18h (America/Sao_Paulo) e monitor PNCP de hora
  em hora, **fatiado por grupo de modalidades em rotação** para caber no
  Free (10ms de CPU e 50 subrequisições por invocação). Cobertura parcial
  fica registrada em `execucoes_sync` e visível em Configurações /
  `GET /api/sync/saude`; a varredura completa continua sendo a local.
- Atualizar: `npm run deploy` (build OpenNext + Wrangler; exige
  `wrangler login`). Migrações D1 em `migrations-d1/`
  (`npm run db:migrate:d1`).
- Trocar a senha: painel Cloudflare > Workers > licitahelper > Settings >
  Variables and Secrets > `APP_PASSWORD`.

## Multi-fonte (requisito futuro, registrado em 31/12/2026)

O Conlicitação não puxa só do PNCP: ele varre diversos sites/portais.
Hoje o Licitahelper ingere só o PNCP. Para competir, um passo próprio
depois do deploy deve adicionar outras fontes (portais de compras,
diários oficiais, sites de órgãos), reaproveitando a mesma triagem
PrimeUp, dedupe e boletim. Não implementado ainda.

Detalhes técnicos em [SPEC.md](SPEC.md).
