/**
 * Copies every item from the local data/app.db into Turso (TURSO_DATABASE_URL).
 * Existing rows (same id) are replaced, so it is safe to re-run.
 *   npm run db:push-turso
 */
import { createClient } from "@libsql/client";
import path from "node:path";
import { client as remote } from "../app/db/client.server"; // also creates the tables remotely

if (!process.env.TURSO_DATABASE_URL) throw new Error("TURSO_DATABASE_URL is not set");
const local = createClient({ url: `file:${path.resolve("data/app.db")}` });
const { rows, columns } = await local.execute("SELECT * FROM items ORDER BY id");
const sql = `INSERT OR REPLACE INTO items (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`;

for (let i = 0; i < rows.length; i += 200) {
  await remote.batch(
    rows.slice(i, i + 200).map((r) => ({ sql, args: columns.map((c) => r[c] as any) })),
    "write",
  );
  console.log(`  ${Math.min(i + 200, rows.length)}/${rows.length}`);
}
const n = await remote.execute("SELECT category, count(*) AS n FROM items GROUP BY 1");
console.log("Turso now has:", Object.fromEntries(n.rows.map((r) => [r.category, r.n])));
