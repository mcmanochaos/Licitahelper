import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { closeDb, db } from "../src/db";
import {
  documentos,
  filtrosSalvos,
  itensLicitacao,
  licitacoes,
  oportunidadeDocumentos,
  oportunidadeEventos,
  oportunidadeNotas,
  oportunidades,
} from "../src/db/schema";
import { getStorageProvider } from "../src/lib/storage";
import { DEFAULT_ORGANIZATION_ID } from "../src/lib/tenant";

function addDaysIso(days: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDaysDate(days: number, hour = 10): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
}

function makeMinimalPdf(title: string): Buffer {
  const safe = title.replace(/[^\x20-\x7E]/g, " ");
  const content = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length ${44 + safe.length} >> stream
BT /F1 14 Tf 50 780 Td (LicitaHelper - ${safe}) Tj ET
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000360 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
430
%%EOF`;
  return Buffer.from(content, "utf-8");
}

async function seed() {
  // Seed é SÓ exemplo, nunca roda por padrão: exige a flag explícita.
  const explicito =
    process.argv.includes("--exemplo") || process.env.SEED_EXEMPLO === "1";
  if (!explicito) {
    console.error(
      "[seed] Recusado: este script insere dados INVENTADOS de exemplo.\n" +
        "Para uso real, não rode o seed — o banco começa vazio e a varredura PNCP popula com dados reais:\n" +
        "  npm run sync:pncp\n" +
        "Se você quer mesmo os exemplos (demonstração), rode:\n" +
        "  npm run db:seed:exemplo",
    );
    process.exitCode = 2;
    return;
  }
  console.log("[seed] MODO EXEMPLO: inserindo dados inventados de demonstração...");

  const [{ licCount }] = await db
    .select({ licCount: sql<number>`count(*)::int` })
    .from(licitacoes);

  if (Number(licCount) === 0) {
    console.log("[seed] Inserindo licitações de exemplo...");
    const insertedLics = await db
      .insert(licitacoes)
      .values([
        {
          numeroControlePNCP: "46395000000139-1-000101/2026",
          cnpjOrgao: "46395000000139",
          razaoSocialOrgao: "Prefeitura Municipal de São Paulo - SMS",
          uf: "SP",
          municipio: "São Paulo",
          modalidade: "Pregão - Eletrônico",
          codigoModalidade: 6,
          objeto:
            "Aquisição de notebooks corporativos e estações de trabalho para modernização das unidades básicas de saúde e centros administrativos.",
          valorEstimado: "1450000.00",
          dataPublicacao: addDaysDate(-5, 9),
          dataAberturaProposta: addDaysDate(3, 10),
          dataEncerramentoProposta: addDaysDate(5, 10),
          status: "Divulgada no PNCP",
          urlEdital: "https://pncp.gov.br/app/editais/46395000000139/2026/101",
          origem: "SEED_EXEMPLO",
          anoCompra: 2026,
          sequencialCompra: 101,
          numeroCompra: "015/2026",
          modoDisputa: "Aberto",
          srp: true,
        },
        {
          numeroControlePNCP: "18715383000140-1-000202/2026",
          cnpjOrgao: "18715383000140",
          razaoSocialOrgao: "Secretaria de Estado de Planejamento de Minas Gerais",
          uf: "MG",
          municipio: "Belo Horizonte",
          modalidade: "Pregão - Eletrônico",
          codigoModalidade: 6,
          objeto:
            "Contratação de serviços contínuos de computação em nuvem (IaaS/PaaS), suporte técnico especializado e migração de cargas de trabalho.",
          valorEstimado: "3200000.00",
          dataPublicacao: addDaysDate(-3, 14),
          dataAberturaProposta: addDaysDate(8, 9),
          dataEncerramentoProposta: addDaysDate(12, 17),
          status: "Divulgada no PNCP",
          urlEdital: "https://pncp.gov.br/app/editais/18715383000140/2026/202",
          origem: "SEED_EXEMPLO",
          anoCompra: 2026,
          sequencialCompra: 202,
          numeroCompra: "042/2026",
          modoDisputa: "Aberto-Fechado",
          srp: false,
        },
        {
          numeroControlePNCP: "42498733000148-1-000303/2026",
          cnpjOrgao: "42498733000148",
          razaoSocialOrgao: "Prefeitura da Cidade do Rio de Janeiro",
          uf: "RJ",
          municipio: "Rio de Janeiro",
          modalidade: "Dispensa de Licitação",
          codigoModalidade: 8,
          objeto:
            "Fornecimento de licenças de software de segurança cibernética e monitoramento de endpoints para equipe de TI municipal.",
          valorEstimado: "54800.00",
          dataPublicacao: addDaysDate(-2, 11),
          dataAberturaProposta: addDaysDate(1, 14),
          dataEncerramentoProposta: addDaysDate(2, 16),
          status: "Divulgada no PNCP",
          urlEdital: "https://pncp.gov.br/app/editais/42498733000148/2026/303",
          origem: "SEED_EXEMPLO",
          anoCompra: 2026,
          sequencialCompra: 303,
          numeroCompra: "009/2026",
          modoDisputa: "Dispensa com disputa",
          srp: false,
        },
        {
          numeroControlePNCP: "76417005000186-1-000404/2026",
          cnpjOrgao: "76417005000186",
          razaoSocialOrgao: "Tribunal de Justiça do Estado do Paraná",
          uf: "PR",
          municipio: "Curitiba",
          modalidade: "Concorrência - Eletrônica",
          codigoModalidade: 4,
          objeto:
            "Reforma e adequação elétrica e de cabeamento estruturado nos fóruns da Região Metropolitana de Curitiba.",
          valorEstimado: "4850000.00",
          dataPublicacao: addDaysDate(-10, 8),
          dataAberturaProposta: addDaysDate(18, 10),
          dataEncerramentoProposta: addDaysDate(25, 17),
          status: "Divulgada no PNCP",
          urlEdital: "https://pncp.gov.br/app/editais/76417005000186/2026/404",
          origem: "SEED_EXEMPLO",
          anoCompra: 2026,
          sequencialCompra: 404,
          numeroCompra: "004/2026",
          modoDisputa: "Aberto-Fechado",
          srp: false,
        },
        {
          numeroControlePNCP: "00394460000141-1-000505/2026",
          cnpjOrgao: "00394460000141",
          razaoSocialOrgao: "Ministério da Gestão e da Inovação em Serviços Públicos",
          uf: "DF",
          municipio: "Brasília",
          modalidade: "Pregão - Eletrônico",
          codigoModalidade: 6,
          objeto:
            "Registro de preços para aquisição de monitores ultrawide, webcams Full HD e headsets corporativos para trabalho híbrido.",
          valorEstimado: "980000.00",
          dataPublicacao: addDaysDate(-1, 16),
          dataAberturaProposta: addDaysDate(14, 9),
          dataEncerramentoProposta: addDaysDate(16, 17),
          status: "Divulgada no PNCP",
          urlEdital: "https://pncp.gov.br/app/editais/00394460000141/2026/505",
          origem: "SEED_EXEMPLO",
          anoCompra: 2026,
          sequencialCompra: 505,
          numeroCompra: "088/2026",
          modoDisputa: "Aberto",
          srp: true,
        },
        {
          numeroControlePNCP: "92963560000160-1-000606/2026",
          cnpjOrgao: "92963560000160",
          razaoSocialOrgao: "Prefeitura Municipal de Porto Alegre",
          uf: "RS",
          municipio: "Porto Alegre",
          modalidade: "Pregão - Eletrônico",
          codigoModalidade: 6,
          objeto:
            "Locação de equipamentos de impressão multifuncionais com fornecimento de suprimentos e manutenção preventiva.",
          valorEstimado: "620000.00",
          dataPublicacao: addDaysDate(-4, 13),
          dataAberturaProposta: addDaysDate(6, 10),
          dataEncerramentoProposta: addDaysDate(9, 17),
          status: "Divulgada no PNCP",
          urlEdital: "https://pncp.gov.br/app/editais/92963560000160/2026/606",
          origem: "SEED_EXEMPLO",
          anoCompra: 2026,
          sequencialCompra: 606,
          numeroCompra: "023/2026",
          modoDisputa: "Aberto",
          srp: true,
        },
      ])
      .returning();

    if (insertedLics[0]) {
      await db.insert(itensLicitacao).values([
        {
          licitacaoId: insertedLics[0].id,
          numeroItem: 1,
          descricao: "Notebook corporativo i7 16GB RAM 512GB SSD tela 14\"",
          quantidade: "150.0000",
          unidade: "UN",
          valorUnitarioEstimado: "6500.0000",
          valorTotal: "975000.00",
        },
        {
          licitacaoId: insertedLics[0].id,
          numeroItem: 2,
          descricao: "Estação de trabalho desktop i7 32GB RAM 1TB NVMe",
          quantidade: "50.0000",
          unidade: "UN",
          valorUnitarioEstimado: "9500.0000",
          valorTotal: "475000.00",
        },
      ]);
      await db
        .update(licitacoes)
        .set({ itensSincronizadosEm: new Date() })
        .where(eq(licitacoes.id, insertedLics[0].id));
    }

    await db.insert(filtrosSalvos).values([
      {
        organizationId: DEFAULT_ORGANIZATION_ID,
        nome: "[Exemplo] TI - Pregões SP/MG/DF",
        palavrasInclusao: ["notebook", "nuvem", "software"],
        palavrasExclusao: ["locação"],
        ufs: ["SP", "MG", "DF"],
        modalidades: ["Pregão - Eletrônico"],
        valorMin: "50000.00",
        valorMax: "5000000.00",
      },
      {
        organizationId: DEFAULT_ORGANIZATION_ID,
        nome: "[Exemplo] Dispensas Rápidas",
        palavrasInclusao: [],
        palavrasExclusao: [],
        ufs: [],
        modalidades: ["Dispensa de Licitação"],
        valorMin: null,
        valorMax: "100000.00",
      },
    ]);
  } else {
    console.log(`[seed] ${licCount} licitações já existem — pulando.`);
  }

  // Documentos no Cofre
  const [{ docCount }] = await db
    .select({ docCount: sql<number>`count(*)::int` })
    .from(documentos);

  let seedDocs: { id: string; nome: string }[] = [];

  if (Number(docCount) === 0) {
    console.log("[seed] Inserindo certidões de exemplo no Cofre...");
    const storage = getStorageProvider();

    const docSpecs = [
      {
        nome: "CND Federal (RFB / PGFN)",
        categoria: "CERTIDAO_FEDERAL" as const,
        numeroDocumento: "2025-RFB-881294",
        orgaoEmissor: "Receita Federal do Brasil",
        dataEmissao: addDaysIso(-190),
        dataValidade: addDaysIso(-10), // VENCIDO
        observacoes: "Emitir nova via no portal e-CAC.",
        fileName: "cnd-federal-rfb.pdf",
      },
      {
        nome: "Certificado de Regularidade FGTS (CRF)",
        categoria: "FGTS" as const,
        numeroDocumento: "2026-CRF-55012",
        orgaoEmissor: "Caixa Econômica Federal",
        dataEmissao: addDaysIso(-26),
        dataValidade: addDaysIso(4), // CRITICO (<= 7 dias)
        observacoes: "Renovar antes da disputa da SMS-SP.",
        fileName: "crf-fgts.pdf",
      },
      {
        nome: "Certidão Negativa Trabalhista (CNDT)",
        categoria: "TRABALHISTA" as const,
        numeroDocumento: "CNDT-9920144/2026",
        orgaoEmissor: "TST - Justiça do Trabalho",
        dataEmissao: addDaysIso(-170),
        dataValidade: addDaysIso(10), // ATENCAO (<= 30 dias)
        observacoes: "Agendar renovação automática.",
        fileName: "cndt-trabalhista.pdf",
      },
      {
        nome: "Contrato Social Consolidado",
        categoria: "CONTRATO_SOCIAL" as const,
        numeroDocumento: "JUCESP-35260119",
        orgaoEmissor: "JUCESP",
        dataEmissao: addDaysIso(-240),
        dataValidade: addDaysIso(120), // VALIDO (> 30 dias)
        observacoes: "Última alteração contratual registrada.",
        fileName: "contrato-social.pdf",
      },
    ];

    for (const spec of docSpecs) {
      const buffer = makeMinimalPdf(spec.nome);
      const uploaded = await storage.upload({
        organizationId: DEFAULT_ORGANIZATION_ID,
        fileName: spec.fileName,
        mimeType: "application/pdf",
        buffer,
      });

      const [created] = await db
        .insert(documentos)
        .values({
          organizationId: DEFAULT_ORGANIZATION_ID,
          nome: spec.nome,
          categoria: spec.categoria,
          numeroDocumento: spec.numeroDocumento,
          orgaoEmissor: spec.orgaoEmissor,
          dataEmissao: spec.dataEmissao,
          dataValidade: spec.dataValidade,
          arquivoUrl: uploaded.url,
          mimeType: "application/pdf",
          tamanhoBytes: buffer.byteLength,
          observacoes: spec.observacoes,
        })
        .returning({ id: documentos.id, nome: documentos.nome });

      seedDocs.push(created);
    }
  } else {
    seedDocs = await db
      .select({ id: documentos.id, nome: documentos.nome })
      .from(documentos)
      .limit(4);
    console.log(`[seed] ${docCount} documentos já existem — pulando.`);
  }

  // Oportunidades iniciais (Kanban)
  const [{ opCount }] = await db
    .select({ opCount: sql<number>`count(*)::int` })
    .from(oportunidades);

  if (Number(opCount) === 0) {
    const allLics = await db.select().from(licitacoes).limit(3);
    if (allLics.length > 0) {
      console.log("[seed] Inserindo oportunidades, notas, eventos e checklist...");

      const [op1] = await db
        .insert(oportunidades)
        .values({
          organizationId: DEFAULT_ORGANIZATION_ID,
          licitacaoId: allLics[0].id,
          status: "ANALISE",
          favorito: true,
          prioridade: "ALTA",
          responsavel: "Ana Silva",
          valorProposta: "1390000.00",
          ordem: 0,
        })
        .returning();

      await db.insert(oportunidadeNotas).values({
        oportunidadeId: op1.id,
        autor: "Ana Silva",
        conteudo:
          "Confirmar especificação mínima de autonomia de bateria (10h) com o fornecedor principal antes da precificação.",
      });

      await db.insert(oportunidadeEventos).values([
        {
          oportunidadeId: op1.id,
          titulo: "Prazo limite de esclarecimentos",
          tipo: "ESCLARECIMENTO",
          dataHora: addDaysDate(1, 17),
          concluido: false,
        },
        {
          oportunidadeId: op1.id,
          titulo: "Sessão de disputa eletrônica",
          tipo: "DISPUTA",
          dataHora: addDaysDate(5, 10),
          concluido: false,
        },
      ]);

      await db.insert(oportunidadeDocumentos).values([
        {
          oportunidadeId: op1.id,
          documentoId: seedDocs[1]?.id ?? null,
          nomeExigido: "CRF - Regularidade FGTS",
          obrigatorio: true,
          status: seedDocs[1] ? "ANEXADO" : "PENDENTE",
        },
        {
          oportunidadeId: op1.id,
          documentoId: null,
          nomeExigido: "Atestado de capacidade técnica (TI)",
          obrigatorio: true,
          status: "PENDENTE",
        },
      ]);

      if (allLics[1]) {
        const [op2] = await db
          .insert(oportunidades)
          .values({
            organizationId: DEFAULT_ORGANIZATION_ID,
            licitacaoId: allLics[1].id,
            status: "TRIAGEM",
            favorito: false,
            prioridade: "MEDIA",
            responsavel: "Carlos Lima",
            ordem: 0,
          })
          .returning();

        await db.insert(oportunidadeEventos).values({
          oportunidadeId: op2.id,
          titulo: "Revisão do Termo de Referência (Cloud)",
          tipo: "OUTRO",
          dataHora: addDaysDate(4, 15),
          concluido: false,
        });
      }

      if (allLics[2]) {
        await db.insert(oportunidades).values({
          organizationId: DEFAULT_ORGANIZATION_ID,
          licitacaoId: allLics[2].id,
          status: "PROPOSTA",
          favorito: true,
          prioridade: "ALTA",
          valorProposta: "51900.00",
          responsavel: "Ana Silva",
          ordem: 0,
        });
      }
    }
  } else {
    console.log(`[seed] ${opCount} oportunidades já existem — pulando.`);
  }

  console.log("[seed] Concluído com sucesso.");
}

seed()
  .catch((err) => {
    console.error("[seed] Erro:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
