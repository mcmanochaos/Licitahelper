import { sql, type SQL } from "drizzle-orm";

/**
 * ILIKE compatível com Postgres e SQLite/D1.
 * SQLite não tem ILIKE; lower() dos dois lados resolve (ASCII; acentos
 * continuam sensíveis no D1, limitação conhecida do plano Free).
 */
export function ilikeCompat(column: unknown, pattern: string): SQL {
  return sql`lower(${column as never}) like lower(${pattern})`;
}
