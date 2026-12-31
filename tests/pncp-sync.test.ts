import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { mapPncpContratacaoToRow } from "../src/lib/pncp/mapper";
import {
  buildPncpJanelaUrl,
  planejarJanela,
  somarDias,
} from "../src/lib/pncp/sync";
import {
  pncpContratacaoSchema,
  pncpPropostaResponseSchema,
} from "../src/lib/pncp/types";

const fixture = JSON.parse(
  readFileSync(
    path.resolve(process.cwd(), "tests/fixtures/pncp-publicacao-pagina.json"),
    "utf-8",
  ),
);

describe("fixture real do PNCP (publicação, pregão eletrônico)", () => {
  it("página real valida no schema e mapeia para linha do banco", () => {
    const parsed = pncpPropostaResponseSchema.safeParse(fixture);
    assert.equal(parsed.success, true);
    if (!parsed.success) return;
    assert.ok(parsed.data.totalRegistros > 0);
    assert.equal(parsed.data.data.length, 3);

    for (const raw of parsed.data.data) {
      const item = pncpContratacaoSchema.safeParse(raw);
      assert.equal(item.success, true);
      if (!item.success) continue;
      const row = mapPncpContratacaoToRow(item.data, 6);
      assert.match(row.numeroControlePNCP, /^\d{14}-\d+-\d+\/\d{4}$/);
      assert.equal(row.cnpjOrgao.length, 14);
      assert.equal(row.origem, "PNCP");
      assert.ok(row.objeto.length > 0);
      assert.ok(row.urlEdital?.startsWith("http"));
    }
  });
});

describe("planejamento de janela da varredura", () => {
  it("primeira varredura usa a janela inicial", () => {
    assert.deepEqual(
      planejarJanela({ hoje: "2026-12-31", diasJanela: 3 }),
      { inicio: "2026-12-29", fim: "2026-12-31" },
    );
  });

  it("com checkpoint, retoma com sobreposição de 1 dia", () => {
    assert.deepEqual(
      planejarJanela({ hoje: "2027-01-05", checkpointAte: "2026-12-31" }),
      { inicio: "2026-12-30", fim: "2027-01-05" },
    );
  });

  it("janela explícita vence checkpoint", () => {
    assert.deepEqual(
      planejarJanela({
        hoje: "2027-01-05",
        dataInicial: "2026-12-01",
        dataFinal: "2026-12-31",
        checkpointAte: "2026-12-31",
      }),
      { inicio: "2026-12-01", fim: "2026-12-31" },
    );
  });

  it("somarDias atravessa mês e ano", () => {
    assert.equal(somarDias("2026-12-31", 1), "2027-01-01");
    assert.equal(somarDias("2027-01-01", -2), "2026-12-30");
  });

  it("URL da janela usa AAAAMMDD e modalidade obrigatória", () => {
    const url = buildPncpJanelaUrl({
      endpoint: "publicacao",
      dataInicial: "2026-12-29",
      dataFinal: "2026-12-31",
      codigoModalidade: 6,
      pagina: 2,
      tamanhoPagina: 50,
    });
    assert.match(url, /contratacoes\/publicacao\?/);
    assert.match(url, /dataInicial=20261229/);
    assert.match(url, /dataFinal=20261231/);
    assert.match(url, /codigoModalidadeContratacao=6/);
    assert.match(url, /pagina=2/);
  });
});
