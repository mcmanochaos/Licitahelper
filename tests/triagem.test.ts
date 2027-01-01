import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { triarLicitacao } from "../src/lib/inteligencia/triagem";

const REF = new Date("2026-12-31T12:00:00-03:00");
const FUTURO = "2027-01-20T10:00:00-03:00";

function lic(objeto: string, extra: Record<string, unknown> = {}) {
  return {
    objeto,
    razaoSocialOrgao: "Órgão de Teste",
    valorEstimado: "1000000.00",
    dataEncerramentoProposta: FUTURO,
    status: "Divulgada no PNCP",
    origem: "PNCP",
    ...extra,
  };
}

describe("triagem PrimeUp — prioridades", () => {
  it("RASP entra como prioridade máxima", () => {
    const r = triarLicitacao(
      lic("Aquisição de solução RASP para proteção de aplicações web"),
      REF,
    );
    assert.equal(r.aprovada, true);
    assert.equal(r.familia, "RASP");
    assert.equal(r.relevancia, 100);
  });

  it("'raspagem' não dispara RASP", () => {
    const r = triarLicitacao(lic("Serviço de raspagem e pintura de muros"), REF);
    assert.equal(r.aprovada, false);
  });

  it("Atlassian acima do piso entra; abaixo é ignorado; sem valor alerta", () => {
    const acima = triarLicitacao(
      lic("Licenças Jira Cloud Premium e Confluence", {
        valorEstimado: "2656998.00",
      }),
      REF,
    );
    assert.equal(acima.aprovada, true);
    assert.equal(acima.familia, "ATLASSIAN");

    const abaixo = triarLicitacao(
      lic("Licenças Jira para 10 usuários", { valorEstimado: "60009.90" }),
      REF,
    );
    assert.equal(abaixo.aprovada, false);
    assert.match(abaixo.motivoDescarte ?? "", /500 mil/);

    const semValor = triarLicitacao(
      lic("Renovação Atlassian Jira e Confluence", { valorEstimado: null }),
      REF,
    );
    assert.equal(semValor.aprovada, true);
    assert.equal(semValor.alertas.length, 1);
    assert.match(semValor.alertas[0], /não divulgado/);
  });

  it("IBM só nas frentes permitidas", () => {
    assert.equal(
      triarLicitacao(lic("Licenças IBM Guardium para proteção de dados"), REF)
        .familia,
      "IBM",
    );
    assert.equal(
      triarLicitacao(lic("Plataforma IBM Watsonx para IA generativa"), REF)
        .aprovada,
      true,
    );
    const fora = triarLicitacao(
      lic("Suporte IBM Db2 e WebSphere Application Server"),
      REF,
    );
    assert.equal(fora.aprovada, false);
    assert.match(fora.motivoDescarte ?? "", /IBM fora/);
  });

  it("AppSec e serviços de TI entram por combinação precisa", () => {
    assert.equal(
      triarLicitacao(lic("Ferramenta SAST e DAST para DevSecOps"), REF)
        .familia,
      "APPSEC",
    );
    assert.equal(
      triarLicitacao(
        lic("Contratação de fábrica de software para desenvolvimento de sistemas"),
        REF,
      ).familia,
      "SERVICOS_TI",
    );
    assert.equal(
      triarLicitacao(
        lic("Consultoria especializada em engenharia de software e agilidade"),
        REF,
      ).aprovada,
      true,
    );
    // "software" sozinho não basta
    assert.equal(
      triarLicitacao(lic("Aquisição de licenças de software antivírus"), REF)
        .aprovada,
      false,
    );
  });

  it("ruído real da varredura de 31/12/2026 não entra como serviço de TI", () => {
    const ruidos = [
      "Ar Condicionado - Manutenção de Sistemas / Limpeza",
      "Manutenção de Sistemas de Refrigeração",
      "Contratação de consultoria e assessoria tributária, com software de apoio",
      "Prestação de serviços de assessoria e consultoria administrativa na gestão de sistemas municipais",
      "Serviços técnicos especializados de engenharia e assessoria técnica em radiodifusão, com testes de sinal",
      "Contratação de serviços especializados de desenvolvimento institucional e diagnóstico",
    ];
    for (const objeto of ruidos) {
      assert.equal(
        triarLicitacao(lic(objeto), REF).aprovada,
        false,
        objeto,
      );
    }
    // Nome do órgão não dispara família (instituto "de Tecnologia").
    assert.equal(
      triarLicitacao(
        lic("Ar Condicionado - Manutenção de Sistemas / Limpeza", {
          razaoSocialOrgao:
            "INSTITUTO FEDERAL DE EDUCACAO, CIENCIA E TECNOLOGIA",
        }),
        REF,
      ).aprovada,
      false,
    );
    // Manutenção de sistemas COM contexto de TI continua entrando.
    assert.equal(
      triarLicitacao(
        lic("Manutenção de sistemas de informação e suporte a aplicações"),
        REF,
      ).aprovada,
      true,
    );
  });
});

describe("triagem PrimeUp — exclusões duras", () => {
  const casos: [string, RegExp][] = [
    ["Serviços de desenvolvimento de sistemas com conta vinculada", /Conta vinculada/],
    ["Contratação de helpdesk e suporte ao usuário de TI", /Helpdesk/],
    ["Serviços de SOC e monitoramento de segurança", /SOC/],
    ["Licenças Snyk para análise de código", /fora do portfólio/],
    ["Plataforma Dynatrace de observabilidade", /fora do portfólio/],
    ["Repositório GitLab para versionamento de código", /GitLab isolado/],
    [
      "Desenvolvimento de sistemas, exigida certificação ISO 27001 da contratada",
      /ISO 27001/,
    ],
    [
      "Aquisição de notebooks e monitores para escolas municipais",
      /Hardware/,
    ],
  ];

  for (const [objeto, padrao] of casos) {
    it(`descarta: ${objeto.slice(0, 50)}`, () => {
      const r = triarLicitacao(lic(objeto), REF);
      assert.equal(r.aprovada, false);
      assert.match(r.motivoDescarte ?? "", padrao);
    });
  }

  it("GitLab junto do Jira (plugin) não descarta", () => {
    const r = triarLicitacao(
      lic("Licenças Jira Cloud com plugin de integração GitLab", {
        valorEstimado: "800000.00",
      }),
      REF,
    );
    assert.equal(r.aprovada, true);
    assert.equal(r.familia, "ATLASSIAN");
  });

  it("ME/EPP exclusiva descarta; cota reservada não", () => {
    const exclusiva = triarLicitacao(
      lic(
        "Desenvolvimento de sistemas, participação exclusiva para microempresas e empresas de pequeno porte",
      ),
      REF,
    );
    assert.equal(exclusiva.aprovada, false);
    assert.match(exclusiva.motivoDescarte ?? "", /ME\/EPP/);

    const cota = triarLicitacao(
      lic(
        "Desenvolvimento de sistemas com cota reservada para microempresas",
      ),
      REF,
    );
    assert.equal(cota.aprovada, true);
  });

  it("vencida, suspensa e fora do PNCP não entram", () => {
    assert.equal(
      triarLicitacao(
        lic("Licenças Jira", {
          valorEstimado: "900000.00",
          dataEncerramentoProposta: "2026-12-01T10:00:00-03:00",
        }),
        REF,
      ).aprovada,
      false,
    );
    assert.equal(
      triarLicitacao(lic("Solução RASP", { status: "Suspensa" }), REF)
        .aprovada,
      false,
    );
    assert.equal(
      triarLicitacao(lic("Solução RASP", { origem: "OUTRA" }), REF)
        .aprovada,
      false,
    );
  });
});
