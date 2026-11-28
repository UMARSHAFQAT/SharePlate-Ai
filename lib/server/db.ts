import { Pool, type PoolClient, type QueryResultRow } from "pg";

declare global {
  var __shareplatePgPool: Pool | undefined;
}

function isPlaceholder(value: string | undefined) {
  if (!value) return true;
  const v = value.trim();
  return !v || v.includes("[YOUR-") || v.startsWith("your-");
}

export function isDbConfigured() {
  return !isPlaceholder(process.env.DATABASE_URL);
}

function resolveSsl(urlString: string) {
  try {
    const parsed = new URL(urlString);
    const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    return local ? false : { rejectUnauthorized: false };
  } catch {
    return { rejectUnauthorized: false };
  }
}

/**
 * Server-only PostgreSQL pool using DATABASE_URL.
 * Reuses a global singleton in dev so Next.js HMR does not exhaust connections.
 */
export function getPool(): Pool {
  if (!isDbConfigured()) {
    throw new Error("Database is not configured. Add DATABASE_URL to .env.local.");
  }
  if (!globalThis.__shareplatePgPool) {
    const connectionString = process.env.DATABASE_URL!.trim();
    globalThis.__shareplatePgPool = new Pool({
      connectionString,
      ssl: resolveSsl(connectionString),
      max: 5,
    });
  }
  return globalThis.__shareplatePgPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) {
  return getPool().query<T>(text, params);
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (err) {
    await client.query("rollback").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
