import "dotenv/config";
import { closeDb } from "../src/db";
import { gerarBoletim } from "../src/lib/boletins/gerarBoletim";

/**
 * Gera um boletim manual agora (varredura PNCP + triagem PrimeUp).
 * É o comando que o agendador do passo 4 vai chamar nos horários definidos.
 *   npm run boletim
 *   npm run boletim -- --sem-sync   (só tria a base local)
 */
async function main() {
  const skipExternalSync = process.argv.includes("--sem-sync");
  const { boletim, warning } = await gerarBoletim({
    slot: "MANUAL",
    skipExternalSync,
  });
  console.log(
    `[boletim] ${boletim.dataReferencia} ${boletim.slot}: ${boletim.totalNovas} item(ns) novo(s) na triagem PrimeUp.`,
  );
  if (warning) console.log(`[boletim] Aviso: ${warning}`);
}

main()
  .catch((err) => {
    console.error("[boletim] Erro fatal:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
