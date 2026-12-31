import "dotenv/config";
import { closeDb } from "../src/db";
import { syncPncp } from "../src/lib/pncp/sync";
import type { SyncPncpOptions } from "../src/lib/pncp/types";

/**
 * Varredura PNCP confiável (publicação + atualização, paginação até o fim).
 *
 * Exemplos (um comando por vez; o PowerShell antigo não aceita &&):
 *   npm run sync:pncp
 *   npm run sync:pncp -- --dias=3
 *   npm run sync:pncp -- --inicio=2026-12-01 --fim=2026-12-31
 *   npm run sync:pncp -- --modalidades=6,8 --uf=SP
 *
 * Sem --dias/--inicio, continua do checkpoint da última varredura completa.
 */
function parseArgs(argv: string[]): SyncPncpOptions {
  const opts: SyncPncpOptions = {};

  for (const arg of argv) {
    if (arg.startsWith("--uf=")) {
      opts.uf = arg.slice("--uf=".length).trim().toUpperCase();
    } else if (arg.startsWith("--modalidades=")) {
      const vals = arg
        .slice("--modalidades=".length)
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0);
      if (vals.length > 0) opts.modalidades = vals;
    } else if (arg.startsWith("--dias=")) {
      const n = Number(arg.slice("--dias=".length));
      if (Number.isInteger(n) && n > 0) opts.diasJanela = n;
    } else if (arg.startsWith("--inicio=")) {
      opts.dataInicial = arg.slice("--inicio=".length).trim();
    } else if (arg.startsWith("--fim=")) {
      opts.dataFinal = arg.slice("--fim=".length).trim();
    } else if (arg.startsWith("--max-pages=")) {
      const n = Number(arg.slice("--max-pages=".length));
      if (Number.isInteger(n) && n > 0) opts.maxPages = n;
    } else if (arg === "--with-items") {
      opts.withItems = true;
    } else if (arg === "--sem-atualizacao") {
      opts.comAtualizacao = false;
    }
  }

  return opts;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  console.log("[sync-pncp] Iniciando varredura PNCP com opções:", options);
  const summary = await syncPncp(options);

  console.log(
    `[sync-pncp] Janela ${summary.janelaInicio}..${summary.janelaFim} | ` +
      `${summary.paginasLidas} página(s) | recebidos ${summary.registrosRecebidos}/${summary.totalEsperado} | ` +
      `novas ${summary.novasLicitacoes} | atualizadas ${summary.licitacoesAtualizadas} | ` +
      `inválidos ${summary.registrosInvalidos} | cobertura ${summary.coberturaCompleta ? "COMPLETA" : "PARCIAL"} | ` +
      `${Math.round(summary.duracaoMs / 1000)}s`,
  );
  for (const c of summary.cobertura) {
    console.log(
      `  ${c.endpoint} modalidade ${c.codigoModalidade}: ${c.totalRecebido}/${c.totalEsperado} em ${c.paginasLidas} página(s)${c.completa ? "" : ` — PARCIAL${c.erro ? `: ${c.erro}` : ""}`}`,
    );
  }
  if (summary.erros.length > 0) {
    console.log("[sync-pncp] Avisos:", JSON.stringify(summary.erros, null, 2));
  }
}

main()
  .catch((err) => {
    console.error("[sync-pncp] Erro fatal:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
