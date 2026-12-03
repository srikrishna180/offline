import "~/lib/env.server";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

/**
 * Turso (hosted SQLite) when TURSO_DATABASE_URL is set, otherwise the local
 * file data/app.db — same SQL either way.
 */
const url = process.env.TURSO_DATABASE_URL || `file:${path.resolve("data/app.db")}`;
if (url.startsWith("file:")) fs.mkdirSync(path.dirname(url.slice(5)), { recursive: true });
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
for (const [name, type] of [["image_url", "TEXT"], ["year", "INTEGER"], ["genre", "TEXT"], ["description", "TEXT"]]) {
  if (!cols.has(name)) await client.execute(`ALTER TABLE items ADD COLUMN ${name} ${type}`);
}

export const db = drizzle(client, { schema });
export { schema };
