import "dotenv/config";
import { eq, inArray, like, or } from "drizzle-orm";
import { closeDb, db } from "../src/db";
import { filtrosSalvos, licitacoes } from "../src/db/schema";

/**
 * Remove os dados inventados do seed de exemplo (licitações marcadas como
 * SEED_EXEMPLO, as 6 legadas do seed antigo e filtros "[Exemplo] ...").
 * Oportunidades/itens/boletins ligados a elas somem em cascata.
 * Exige --confirmar para não apagar nada por acidente.
 */
const NUMEROS_SEED_LEGADO = [
  "46395000000139-1-000101/2026",
  "18715383000140-1-000202/2026",
  "42498733000148-1-000303/2026",
  "76417005000186-1-000404/2026",
  "00394460000141-1-000505/2026",
  "92963560000160-1-000606/2026",
];

async function main() {
  if (!process.argv.includes("--confirmar")) {
    console.error(
      "[limpar-exemplos] Nada foi apagado. Para remover os dados de exemplo, rode:\n" +
        "  npm run db:limpar-exemplos -- --confirmar",
    );
    process.exitCode = 2;
    return;
  }

  const removidas = await db
    .delete(licitacoes)
    .where(
      or(
        eq(licitacoes.origem, "SEED_EXEMPLO"),
        inArray(licitacoes.numeroControlePNCP, NUMEROS_SEED_LEGADO),
      ),
    )
    .returning({ id: licitacoes.id });

  const filtros = await db
    .delete(filtrosSalvos)
    .where(like(filtrosSalvos.nome, "[Exemplo]%"))
    .returning({ id: filtrosSalvos.id });

  console.log(
    `[limpar-exemplos] ${removidas.length} licitação(ões) de exemplo e ${filtros.length} filtro(s) de exemplo removidos.`,
  );
  console.log(
    "[limpar-exemplos] Certidões de exemplo no Cofre (se existirem) devem ser excluídas na tela Documentos — o script não apaga documento sem saber se é real.",
  );
}

main()
  .catch((err) => {
    console.error("[limpar-exemplos] Erro:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
