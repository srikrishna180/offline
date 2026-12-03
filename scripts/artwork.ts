/**
 * Fetches covers / posters for items that don't have one yet.
 *   npm run db:artwork            only items never looked up
 *   npm run db:artwork -- --missing  retry items where nothing was found
 *   npm run db:artwork -- --force    re-fetch everything
 *   add --category books to limit to one list
 */
import { and, eq, isNull, or } from "drizzle-orm";
import { db, schema } from "../app/db/client.server";
import { artworkPatch, findArtwork } from "../app/lib/artwork.server";
import { localizeImage } from "../app/lib/images.server";

const force = process.argv.includes("--force");
const missing = process.argv.includes("--missing");
const catArg = process.argv[process.argv.indexOf("--category") + 1];
const category = process.argv.includes("--category") ? catArg : null;
const items = await db
  .select()
  .from(schema.items)
  .where(
    and(
      category ? eq(schema.items.category, category) : undefined,
      force ? undefined : missing ? or(isNull(schema.items.imageUrl), eq(schema.items.imageUrl, "")) : isNull(schema.items.imageUrl),
    ),
  )
  .all();

let found = 0;
for (const [i, item] of items.entries()) {
  const art = await findArtwork(item);
  await db.update(schema.items).set(artworkPatch(force ? { ...item, imageUrl: null, year: null, genre: null } : item, art)).where(eq(schema.items.id, item.id)).run();
  await localizeImage(item.id);
  if (art) found++;
  const note = force && item.imageUrl && art?.imageUrl !== item.imageUrl ? (art ? "  (changed)" : "  (removed)") : "";
  console.log(`[${i + 1}/${items.length}] ${art ? "✓" : "·"} ${item.title}${note}`);
  await new Promise((r) => setTimeout(r, 400));
}
console.log(`Found artwork for ${found} of ${items.length}.`);
