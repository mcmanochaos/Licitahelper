import { sql, type SQL } from "drizzle-orm";

/**
 * ILIKE compatível com Postgres e SQLite/D1.
 * SQLite não tem ILIKE; lower() dos dois lados resolve (ASCII; acentos
 * continuam sensíveis no D1, limitação conhecida do plano Free).
 */
export function ilikeCompat(column: unknown, pattern: string): SQL {
  return sql`lower(${column as never}) like lower(${pattern})`;
}

/** D1 aceita no máximo 100 parâmetros por query; Postgres não tem esse teto prático. */
export const D1_MAX_PARAMS = 90;

export function chunkArray<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
