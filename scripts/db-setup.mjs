import fs from "node:fs/promises";
import path from "node:path";
import nextEnv from "@next/env";
import pg from "pg";

const { loadEnvConfig } = nextEnv;
const { Client } = pg;

const rootDir = process.cwd();
loadEnvConfig(rootDir);

const args = new Set(process.argv.slice(2));
const schemaOnly = args.has("--schema-only");
const seedOnly = args.has("--seed-only");
const migrateOnly = args.has("--migrate-only");

if (schemaOnly && seedOnly) {
  console.error("Choose at most one of --schema-only or --seed-only.");
  process.exit(1);
}

const connectionString = process.env.DATABASE_URL?.trim();
if (!connectionString || connectionString.includes("[YOUR-PASSWORD]") || connectionString.includes("[YOUR-PROJECT-REF]")) {
  console.error(
    [
      "Missing or placeholder DATABASE_URL.",
      "1. Copy .env.example to .env.local",
      "2. Paste your Supabase Postgres connection string into DATABASE_URL (replace [YOUR-PASSWORD] with your real database password)",
      "3. Re-run: npm run db:setup",
    ].join("\n"),
  );
  process.exit(1);
}

function resolveSsl(urlString) {
  try {
    const parsed = new URL(urlString);
    const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    return local ? false : { rejectUnauthorized: false };
  } catch {
    return { rejectUnauthorized: false };
  }
}

async function runSqlFile(client, relativePath) {
  const fullPath = path.join(rootDir, relativePath);
  const sql = await fs.readFile(fullPath, "utf8");
  console.log(`Applying ${relativePath}...`);
  await client.query(sql);
}

/** Applies every file in supabase/migrations in name order (each is additive and re-runnable). */
async function runMigrations(client) {
  const dir = path.join(rootDir, "supabase", "migrations");
  let files = [];
  try {
    files = (await fs.readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  } catch {
    return;
  }
  for (const file of files) await runSqlFile(client, path.join("supabase", "migrations", file));
}

async function main() {
  const client = new Client({
    connectionString,
    ssl: resolveSsl(connectionString),
  });

  try {
    await client.connect();
    console.log("Connected to PostgreSQL.");

    if (!seedOnly && !migrateOnly) {
      await runSqlFile(client, "supabase/schema.sql");
    }
    if (!schemaOnly && !migrateOnly) {
      await runSqlFile(client, "supabase/seed.sql");
    }
    // Migrations run last so accounts and roles survive a re-seed.
    await runMigrations(client);

    const summary = await client.query(`
      select
        (select count(*)::int from public.organizations) as organizations,
        (select count(*)::int from public.ngos) as ngos,
        (select count(*)::int from public.listings) as listings,
        (select count(*)::int from public.reservations) as reservations,
        (select count(*)::int from public.donation_claims) as claims,
        (select count(*)::int from public.listing_events) as events,
        (select count(*)::int from public.app_users) as accounts
    `);
    console.log("Database ready:", summary.rows[0]);
  } finally {
    await client.end().catch(() => {});
  }
}

main().catch((err) => {
  console.error("Database setup failed:", err.message || err);
  process.exit(1);
});
