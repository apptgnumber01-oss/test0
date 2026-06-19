import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema/index";

export type Database = ReturnType<typeof drizzle<typeof schema>>;

/**
 * Creates a per-request Drizzle client bound to Neon's HTTP driver.
 * Neon's HTTP driver is stateless and safe to instantiate per-request in
 * Cloudflare Workers (no persistent TCP connection / connection pool needed).
 */
export function createDb(databaseUrl: string): Database {
  const sql = neon(databaseUrl);
  return drizzle(sql, { schema });
}
