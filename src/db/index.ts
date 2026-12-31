import type { PGlite } from "@electric-sql/pglite";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type postgres from "postgres";
import * as schema from "./schema-pg";
import * as sqliteSchema from "./schema-sqlite";
import { IS_D1 } from "./schema";

export type AppDb = PostgresJsDatabase<typeof schema>;

type DbState = {
  db: AppDb;
  driver: "pglite" | "postgres" | "d1";
  pglite?: PGlite;
  pgClient?: ReturnType<typeof postgres>;
};

const globalForDb = globalThis as unknown as {
  __licitahelperDb?: DbState;
};

function createDbState(): DbState {
  if (IS_D1) {
    // Cloudflare Workers: binding D1 via contexto do OpenNext.
    // Import dinâmico via require para não carregar fora do Workers.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getCloudflareContext } = require("@opennextjs/cloudflare");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { drizzle: drizzleD1 } = require("drizzle-orm/d1");
    const env = getCloudflareContext().env as { DB?: unknown };
    if (!env.DB) {
      throw new Error("Binding D1 'DB' não configurado no Worker.");
    }
    const db = drizzleD1(env.DB, { schema: sqliteSchema }) as unknown as AppDb;
    return { db, driver: "d1" };
  }

  const url =
    process.env.DATABASE_URL ??
    "postgresql://licitacao:licitacao@localhost:5432/licitahelper";

  if (url.startsWith("pglite://")) {
    // Lazy: PGlite (WASM) não entra no caminho do Worker/D1.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require("node:fs");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require("node:path");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PGlite } = require("@electric-sql/pglite");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { drizzle: drizzlePglite } = require("drizzle-orm/pglite");
    const rawPath = url.slice("pglite://".length);
    const dataDir =
      rawPath === ":memory:" || rawPath === ""
        ? undefined
        : path.resolve(process.cwd(), rawPath);

    if (dataDir) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    const pglite = new PGlite(dataDir);
    const db = drizzlePglite(pglite, { schema }) as unknown as AppDb;
    return { db, driver: "pglite", pglite };
  }

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const postgres = require("postgres").default;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { drizzle: drizzlePostgres } = require("drizzle-orm/postgres-js");
  const pgClient = postgres(url, {
    max: process.env.NODE_ENV === "production" ? 10 : 5,
    idle_timeout: 20,
  });
  const db = drizzlePostgres(pgClient, { schema });
  return { db, driver: "postgres", pgClient };
}

function getDbState(): DbState {
  if (!globalForDb.__licitahelperDb) {
    globalForDb.__licitahelperDb = createDbState();
  }
  return globalForDb.__licitahelperDb;
}

export const db: AppDb = new Proxy({} as AppDb, {
  get(_target, prop, receiver) {
    const state = getDbState();
    const value = Reflect.get(state.db, prop, receiver);
    return typeof value === "function" ? value.bind(state.db) : value;
  },
});

export function getDbDriver(): "pglite" | "postgres" | "d1" {
  return getDbState().driver;
}

export function getRawPglite(): PGlite | undefined {
  return getDbState().pglite;
}

export function getRawPgClient(): ReturnType<typeof postgres> | undefined {
  return getDbState().pgClient;
}

export async function closeDb(): Promise<void> {
  const state = globalForDb.__licitahelperDb;
  if (!state) return;
  if (state.driver === "pglite" && state.pglite) {
    await state.pglite.close();
  }
  if (state.driver === "postgres" && state.pgClient) {
    await state.pgClient.end();
  }
  globalForDb.__licitahelperDb = undefined;
}
