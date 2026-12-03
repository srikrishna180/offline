/**
 * Keeps every cover / poster / photo inside the repo at public/images/<category>/.
 * Remote URLs are downloaded once, resized (max 900px) and saved as WebP;
 * the item's imageUrl then points at the local file (/images/...).
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db, schema } from "../db/client.server";

const ROOT = path.resolve("public/images");
const UA = { "User-Agent": "my-lists-app/1.0 (personal list app)" };

const filesFor = (category: string, id: number) => {
  const dir = path.join(ROOT, category);
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.startsWith(`${id}-`)).map((f) => path.join(dir, f)) : [];
};

/** Deletes the local image files of an item. */
export function removeImages(category: string, id: number) {
  for (const f of filesFor(category, id)) fs.rmSync(f, { force: true });
}

async function download(url: string, tries = 3): Promise<Buffer | null> {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: UA });
      if (res.ok) return Buffer.from(await res.arrayBuffer());
      if (res.status === 404) return null;
    } catch {}
    await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
  }
  return null;
}

/**
 * If the item's image is a remote URL, saves it locally and updates the row.
 * Returns the local path, or null when there was nothing to do / it failed.
 */
export async function localizeImage(id: number): Promise<string | null> {
  // Vercel's filesystem is read-only: keep the remote URL there; run
  // `npm run db:images` locally and redeploy to bring new images into the repo.
  if (process.env.VERCEL) return null;
  const item = await db.select().from(schema.items).where(eq(schema.items.id, id)).get();
  if (!item?.imageUrl || !/^https?:\/\//.test(item.imageUrl)) return null;
  const buf = await download(item.imageUrl);
  if (!buf) return null;
  let out: Buffer;
  try {
    const sharp = (await import("sharp")).default; // native; only loaded when needed (never on Vercel)
    out = await sharp(buf).rotate().resize({ width: 900, height: 1350, fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  } catch {
    return null; // not an image
  }
  const hash = crypto.createHash("sha1").update(item.imageUrl).digest("hex").slice(0, 8);
  const dir = path.join(ROOT, item.category);
  fs.mkdirSync(dir, { recursive: true });
  removeImages(item.category, id);
  fs.writeFileSync(path.join(dir, `${id}-${hash}.webp`), out);
  const local = `/images/${item.category}/${id}-${hash}.webp`;
  await db.update(schema.items).set({ imageUrl: local }).where(eq(schema.items.id, id)).run();
  return local;
}
