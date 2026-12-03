/**
 * Downloads every remote image into public/images/<category>/ and points the
 * DB at the local copy. Safe to re-run: local images are skipped.
 *   npm run db:images
 */
import { like } from "drizzle-orm";
import { db, schema } from "../app/db/client.server";
import { localizeImage } from "../app/lib/images.server";

const items = await db.select({ id: schema.items.id }).from(schema.items).where(like(schema.items.imageUrl, "http%")).all();
console.log(`${items.length} remote image(s) to download`);
let ok = 0, failed = 0;
const queue = [...items];
// A few downloads at a time keeps it quick without hammering the image hosts.
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let it = queue.shift(); it; it = queue.shift()) {
      (await localizeImage(it.id)) ? ok++ : failed++;
      if ((ok + failed) % 50 === 0) console.log(`  ${ok + failed}/${items.length}`);
    }
  }),
);
console.log(`Saved ${ok} locally, ${failed} failed (kept their remote URL).`);
