import "dotenv/config";
import path from "node:path";
import { sql } from "drizzle-orm";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { migrate as migratePostgres } from "drizzle-orm/postgres-js/migrator";
import { closeDb, db, getDbDriver } from "../src/db";

async function main() {
  const migrationsFolder = path.resolve(process.cwd(), "src/db/migrations");
  const driver = getDbDriver();

  console.log(`[migrate] Driver: ${driver} | Pasta: ${migrationsFolder}`);

  try {
    await db.execute(sql.raw("CREATE EXTENSION IF NOT EXISTS pg_trgm;"));
    await db.execute(sql.raw("CREATE EXTENSION IF NOT EXISTS unaccent;"));
    console.log("[migrate] Extensões pg_trgm e unaccent habilitadas.");
  } catch (err) {
    console.warn(
      "[migrate] Extensões pg_trgm/unaccent indisponíveis neste ambiente (seguindo com ILIKE padrão):",
      err instanceof Error ? err.message : err,
    );
  }

  if (driver === "pglite") {
    await migratePglite(db as unknown as Parameters<typeof migratePglite>[0], {
      migrationsFolder,
    });
  } else {
    await migratePostgres(db, { migrationsFolder });
  }

  console.log("[migrate] Migrations aplicadas com sucesso.");
}

main()
  .catch((err) => {
    console.error("[migrate] Falha ao aplicar migrations:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
