import "dotenv/config";
import { closeDb } from "../src/db";
import { syncPncpPropostas } from "../src/lib/pncp/sync";

function parseArgs(argv: string[]) {
  const opts: {
    uf?: string;
    modalidades?: number[];
    diasFinais?: number;
    maxPages?: number;
    withItems?: boolean;
  } = {};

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
      if (Number.isInteger(n) && n > 0) opts.diasFinais = n;
    } else if (arg.startsWith("--max-pages=")) {
      const n = Number(arg.slice("--max-pages=".length));
      if (Number.isInteger(n) && n > 0) opts.maxPages = n;
    } else if (arg === "--with-items") {
      opts.withItems = true;
    }
  }

  return opts;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  console.log("[sync-pncp] Iniciando ingestão PNCP com opções:", options);
  const summary = await syncPncpPropostas(options);
  console.log("[sync-pncp] Resumo:", JSON.stringify(summary, null, 2));
}

main()
  .catch((err) => {
    console.error("[sync-pncp] Erro fatal:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
