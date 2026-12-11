import "~/lib/env.server";
import { drizzle } from "drizzle-orm/libsql";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

/**
 * Turso (hosted SQLite) when TURSO_DATABASE_URL is set, otherwise the local
 * file data/app.db — same SQL either way.
 */
if (process.env.VERCEL && !process.env.TURSO_DATABASE_URL) {
  throw new Error("TURSO_DATABASE_URL is not set in the Vercel project's environment variables");
}
const url = process.env.TURSO_DATABASE_URL || `file:${path.resolve("data/app.db")}`;
const local = url.startsWith("file:");
if (local) fs.mkdirSync(path.dirname(url.slice(5)), { recursive: true });
// Remote Turso uses the pure-HTTP client (no native SQLite binary, so it runs
// on serverless); only a local file needs the native one.
const { createClient } = local ? await import("@libsql/client") : await import("@libsql/client/web");
export const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });

// Create tables on first use (cheap: IF NOT EXISTS), then add newer columns.
await client.batch(
  [
    `CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT,
      kind TEXT,
      status TEXT NOT NULL DEFAULT 'todo',
      rating INTEGER,
      notes TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch())
    )`,
    `CREATE INDEX IF NOT EXISTS items_category_idx ON items(category)`,
    `CREATE UNIQUE INDEX IF NOT EXISTS items_category_title_uq ON items(category, title)`,
    // Better Auth tables
    `CREATE TABLE IF NOT EXISTS user (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
      email_verified INTEGER NOT NULL DEFAULT 0, image TEXT,
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS session (
      id TEXT PRIMARY KEY, expires_at INTEGER NOT NULL, token TEXT NOT NULL UNIQUE,
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, ip_address TEXT, user_agent TEXT,
      user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS account (
      id TEXT PRIMARY KEY, account_id TEXT NOT NULL, provider_id TEXT NOT NULL,
      user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
      access_token TEXT, refresh_token TEXT, id_token TEXT,
      access_token_expires_at INTEGER, refresh_token_expires_at INTEGER,
      scope TEXT, password TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS verification (
      id TEXT PRIMARY KEY, identifier TEXT NOT NULL, value TEXT NOT NULL,
      expires_at INTEGER NOT NULL, created_at INTEGER, updated_at INTEGER
    )`,
  ],
  "write",
);
const cols = new Set((await client.execute("PRAGMA table_info(items)")).rows.map((r) => String(r.name)));
for (const [name, type] of [
  ["image_url", "TEXT"], ["year", "INTEGER"], ["genre", "TEXT"], ["description", "TEXT"],
  ["updated_at", "INTEGER"], ["deleted_at", "INTEGER"],
]) {
  if (!cols.has(name)) await client.execute(`ALTER TABLE items ADD COLUMN ${name} ${type}`);
}
if (!cols.has("updated_at")) {
  // One-time backfill so every row has a sync timestamp (ms).
  await client.batch(
    [
      "UPDATE items SET updated_at = created_at * 1000 WHERE updated_at IS NULL",
      "CREATE INDEX IF NOT EXISTS items_updated_at_idx ON items(updated_at)",
    ],
    "write",
  );
}

export const db = drizzle(client, { schema });
export { schema };
