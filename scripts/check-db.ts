/** Prints the items table's columns and sync bookkeeping (runs the startup migration). */
import { client } from "../app/db/client.server";
const cols = (await client.execute("pragma table_info(items)")).rows.map((r) => r.name);
console.log("columns:", cols.join(", "));
const r = (await client.execute("select count(*) n, sum(updated_at is null) missing, sum(deleted_at is not null) deleted from items")).rows[0];
console.log(`rows ${r.n}, missing updated_at ${r.missing}, soft-deleted ${r.deleted}`);
