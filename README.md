# Licitahelper

Portal pessoal de inteligência de licitações da PrimeUp: varre o PNCP
(Portal Nacional de Contratações Públicas), tria pelas regras reais da
PrimeUp e entrega boletim, Kanban, agenda, cofre de certidões e alertas.

Roda **local, só no seu computador** — sem login e sem publicação.
Não exponha o link na internet nesta fase: ainda não há autenticação.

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

## Dados de exemplo (seed)

O seed insere dados **inventados** e nunca roda por padrão:

```powershell
npm run db:seed:exemplo
```

Só para demonstração. Os registros de exemplo ficam marcados e nunca
entram no boletim. Para remover exemplos de um banco que já os tem:

```powershell
npm run db:limpar-exemplos -- --confirmar
```

## Estado e próximos passos

Implementado: busca/filtros, Kanban, documentos, agenda, radar PCA,
alertas, boletins com triagem PrimeUp, varredura PNCP confiável com
checkpoint/cobertura, análise de edital e perguntas com IA (precisa de
`GEMINI_API_KEY` no `.env`), central de chat do pregoeiro (captura
automática ainda não ligada).

Próximos passos planejados: rotina automática agendada (sync + boletins
nos horários definidos), validação do Kanban/documentos com uso real,
IA de edital validada com casos conhecidos e, por último, chat do
pregoeiro com fonte real. Publicação online só depois de login, banco e
storage de produção.

Detalhes técnicos em [SPEC.md](SPEC.md).
