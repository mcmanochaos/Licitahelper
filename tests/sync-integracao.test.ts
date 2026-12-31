import assert from "node:assert/strict";
import path from "node:path";
import { after, before, describe, it } from "node:test";

/**
 * Integração da varredura sem rede: PGlite em memória + fetch injetado
 * servindo páginas no formato real do PNCP. Prova paginação até o fim,
 * dedupe por numeroControlePNCP, cobertura e checkpoint.
 */
process.env.DATABASE_URL = "pglite://:memory:";

function itemPncp(seq: number, objeto: string, status = "Divulgada no PNCP") {
  return {
    numeroControlePNCP: `12345678000199-1-${String(seq).padStart(6, "0")}/2026`,
    orgaoEntidade: { cnpj: "12345678000199", razaoSocial: "Órgão Teste" },
    unidadeOrgao: { ufSigla: "SP", municipioNome: "São Paulo" },
    anoCompra: 2026,
    sequencialCompra: seq,
    numeroCompra: `${seq}/2026`,
    modalidadeId: 6,
    modalidadeNome: "Pregão - Eletrônico",
    modoDisputaNome: "Aberto",
    objetoCompra: objeto,
    valorTotalEstimado: 900000,
    dataPublicacaoPncp: "2026-12-30T09:00:00",
    dataAberturaProposta: "2027-01-15T10:00:00",
    dataEncerramentoProposta: "2027-01-20T10:00:00",
    situacaoCompraNome: status,
    linkSistemaOrigem: null,
    srp: false,
  };
}

describe("syncPncp (integração, sem rede)", () => {
  let syncPncp: typeof import("../src/lib/pncp/sync").syncPncp;
  let getCheckpointsPncp: typeof import("../src/lib/pncp/sync").getCheckpointsPncp;
  let closeDb: typeof import("../src/db").closeDb;

  before(async () => {
    const dbMod = await import("../src/db");
    closeDb = dbMod.closeDb;
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    await migrate(dbMod.db as never, {
      migrationsFolder: path.resolve(process.cwd(), "src/db/migrations"),
    });
    const syncMod = await import("../src/lib/pncp/sync");
    syncPncp = syncMod.syncPncp;
    getCheckpointsPncp = syncMod.getCheckpointsPncp;
  });

  after(async () => {
    await closeDb();
  });

  it("pagina até o fim, deduplica e grava checkpoint completo", async () => {
    const paginasPublicacao = [
      {
        data: [itemPncp(1, "Licenças Jira Cloud"), itemPncp(2, "Solução RASP")],
        totalRegistros: 3,
        totalPaginas: 2,
        numeroPagina: 1,
      },
      {
        data: [itemPncp(3, "Notebooks para escolas")],
        totalRegistros: 3,
        totalPaginas: 2,
        numeroPagina: 2,
      },
    ];
    const fetchJson = async <T>(url: string): Promise<T | null> => {
      if (url.includes("/atualizacao")) {
        // Item 1 mudou de status na janela de atualização.
        return {
          data: [itemPncp(1, "Licenças Jira Cloud", "Suspensa")],
          totalRegistros: 1,
          totalPaginas: 1,
          numeroPagina: 1,
        } as T;
      }
      const pagina = Number(new URL(url).searchParams.get("pagina"));
      return paginasPublicacao[pagina - 1] as T;
    };

    const summary = await syncPncp({
      modalidades: [6],
      dataInicial: "2026-12-29",
      dataFinal: "2026-12-31",
      tamanhoPagina: 10,
      fetchJson,
      agora: new Date("2026-12-31T12:00:00-03:00"),
    });

    assert.equal(summary.coberturaCompleta, true);
    assert.equal(summary.paginasLidas, 3);
    assert.equal(summary.registrosRecebidos, 4);
    assert.equal(summary.totalEsperado, 4);
    // 3 novas (a 4ª leitura é o item 1 atualizado, dedupe por controle PNCP)
    assert.equal(summary.novasLicitacoes, 3);
    assert.ok(
      summary.alteracoes.some((a) => a.camposAlterados.includes("status")),
      "alteração de status detectada via endpoint de atualização",
    );
    assert.ok(summary.execucaoId);

    const checkpoints = await getCheckpointsPncp();
    assert.equal(checkpoints.get("publicacao:6"), "2026-12-31");
    assert.equal(checkpoints.get("atualizacao:6"), "2026-12-31");
  });

  it("teto de páginas marca cobertura parcial, sem checkpoint", async () => {
    const fetchJson = async <T>(url: string): Promise<T | null> => {
      const pagina = Number(new URL(url).searchParams.get("pagina"));
      return {
        data: [itemPncp(100 + pagina, "Licenças Confluence")],
        totalRegistros: 30,
        totalPaginas: 3,
        numeroPagina: pagina,
      } as T;
    };

    const summary = await syncPncp({
      modalidades: [4],
      dataInicial: "2026-12-29",
      dataFinal: "2026-12-31",
      tamanhoPagina: 10,
      maxPages: 1,
      comAtualizacao: false,
      fetchJson,
      agora: new Date("2026-12-31T13:00:00-03:00"),
    });

    assert.equal(summary.coberturaCompleta, false);
    assert.equal(summary.cobertura[0].completa, false);
    const checkpoints = await getCheckpointsPncp();
    assert.equal(checkpoints.get("publicacao:4"), undefined);
  });
});
