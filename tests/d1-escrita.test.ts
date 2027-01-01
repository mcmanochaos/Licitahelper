import assert from "node:assert/strict";
import path from "node:path";
import { after, before, describe, it } from "node:test";

/**
 * Regressão do teto de escrita do D1 Free (rows_written): o sync regravava
 * todo registro relido, mesmo idêntico (~8 linhas por registro com os
 * índices). Agora: idêntico não escreve, alterado escreve, novo escreve.
 * E o boletim não sincroniza de novo se o monitor rodou na última hora.
 */
process.env.DATABASE_URL = "pglite://memory";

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

describe("escrita econômica no D1", () => {
  let syncPncp: typeof import("../src/lib/pncp/sync").syncPncp;
  let licitacaoMudou: typeof import("../src/lib/pncp/sync").licitacaoMudou;
  let syncRecente: typeof import("../src/lib/boletins/gerarBoletim").syncRecente;
  let db: typeof import("../src/db").db;
  let licitacoes: typeof import("../src/db/schema").licitacoes;
  let closeDb: typeof import("../src/db").closeDb;

  before(async () => {
    const dbMod = await import("../src/db");
    db = dbMod.db;
    closeDb = dbMod.closeDb;
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    await migrate(db as never, {
      migrationsFolder: path.resolve(process.cwd(), "src/db/migrations"),
    });
    const syncMod = await import("../src/lib/pncp/sync");
    syncPncp = syncMod.syncPncp;
    licitacaoMudou = syncMod.licitacaoMudou;
    syncRecente = (await import("../src/lib/boletins/gerarBoletim"))
      .syncRecente;
    licitacoes = (await import("../src/db/schema")).licitacoes;
  });

  after(async () => {
    await closeDb();
  });

  const fetchDe = (itens: ReturnType<typeof itemPncp>[]) =>
    async <T>(): Promise<T | null> =>
      ({
        data: itens,
        totalRegistros: itens.length,
        totalPaginas: 1,
        numeroPagina: 1,
      }) as T;

  const rodar = (itens: ReturnType<typeof itemPncp>[], agora: string) =>
    syncPncp({
      modalidades: [6],
      dataInicial: "2026-12-29",
      dataFinal: "2026-12-31",
      tamanhoPagina: 10,
      comAtualizacao: false,
      fetchJson: fetchDe(itens),
      agora: new Date(agora),
    });

  it("novo escreve, idêntico não escreve, alterado escreve", async () => {
    const itens = [itemPncp(1, "Licenças Jira Cloud"), itemPncp(2, "RASP")];

    const primeira = await rodar(itens, "2026-12-31T12:00:00-03:00");
    assert.equal(primeira.novasLicitacoes, 2);
    assert.equal(primeira.licitacoesAtualizadas, 0);

    const antes = await db
      .select({
        numeroControlePNCP: licitacoes.numeroControlePNCP,
        updatedAt: licitacoes.updatedAt,
        ultimaVezVistoEm: licitacoes.ultimaVezVistoEm,
      })
      .from(licitacoes);

    // Mesma janela relida (o monitor horário faz isso): nada pode escrever.
    const segunda = await rodar(itens, "2026-12-31T13:00:00-03:00");
    assert.equal(segunda.novasLicitacoes, 0);
    assert.equal(segunda.licitacoesAtualizadas, 0);
    assert.equal(segunda.registrosSalvos, 2, "IDs continuam retornando");

    const depois = await db
      .select({
        numeroControlePNCP: licitacoes.numeroControlePNCP,
        updatedAt: licitacoes.updatedAt,
        ultimaVezVistoEm: licitacoes.ultimaVezVistoEm,
      })
      .from(licitacoes);
    for (const a of antes) {
      const d = depois.find(
        (x) => x.numeroControlePNCP === a.numeroControlePNCP,
      );
      assert.equal(d?.updatedAt?.getTime(), a.updatedAt?.getTime());
      assert.equal(
        d?.ultimaVezVistoEm?.getTime(),
        a.ultimaVezVistoEm?.getTime(),
        "ultima_vez_visto_em não anda em registro idêntico",
      );
    }

    // Um alterado + um novo: escreve só os dois.
    const terceira = await rodar(
      [
        itemPncp(1, "Licenças Jira Cloud", "Suspensa"),
        itemPncp(2, "RASP"),
        itemPncp(3, "Confluence"),
      ],
      "2026-12-31T14:00:00-03:00",
    );
    assert.equal(terceira.novasLicitacoes, 1);
    assert.equal(terceira.licitacoesAtualizadas, 1);
  });

  it("licitacaoMudou compara todos os campos gravados", () => {
    const base = {
      cnpjOrgao: "12345678000199",
      razaoSocialOrgao: "Órgão",
      uf: "SP",
      municipio: null,
      modalidade: "Pregão - Eletrônico",
      codigoModalidade: 6,
      objeto: "Jira",
      valorEstimado: "900000.00",
      dataPublicacao: new Date("2026-12-30T09:00:00"),
      dataAberturaProposta: null,
      dataEncerramentoProposta: null,
      status: "Divulgada no PNCP",
      urlEdital: null,
      anoCompra: 2026,
      sequencialCompra: 1,
      numeroCompra: "1/2026",
      modoDisputa: "Aberto",
      srp: false,
    };
    assert.equal(licitacaoMudou(base, { ...base }), false);
    assert.equal(
      licitacaoMudou(base, {
        ...base,
        dataPublicacao: new Date("2026-12-30T09:00:00"),
      }),
      false,
      "datas iguais por valor, não por referência",
    );
    assert.equal(licitacaoMudou(base, { ...base, srp: true }), true);
    assert.equal(licitacaoMudou(base, { ...base, municipio: "Campinas" }), true);
  });

  it("syncRecente: boletim pula sync se o monitor rodou na última hora", () => {
    const agora = new Date("2027-01-01T13:00:00-03:00");
    assert.equal(syncRecente(null, agora), false);
    assert.equal(
      syncRecente(
        { finalizadoAt: new Date("2027-01-01T12:30:00-03:00"), iniciadoAt: agora },
        agora,
      ),
      true,
    );
    assert.equal(
      syncRecente(
        { finalizadoAt: new Date("2027-01-01T11:59:00-03:00"), iniciadoAt: agora },
        agora,
      ),
      false,
    );
  });
});
