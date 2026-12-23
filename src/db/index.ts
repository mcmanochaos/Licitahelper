import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePostgres, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type AppDb = PostgresJsDatabase<typeof schema>;

type DbState = {
  db: AppDb;
  driver: "pglite" | "postgres";
  pglite?: PGlite;
  pgClient?: ReturnType<typeof postgres>;
};

const globalForDb = globalThis as unknown as {
  __licitahelperDb?: DbState;
};

function createDbState(): DbState {
  const url =
    process.env.DATABASE_URL ??
    "postgresql://licitacao:licitacao@localhost:5432/licitahelper";

  if (url.startsWith("pglite://")) {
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

export function getDbDriver(): "pglite" | "postgres" {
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
