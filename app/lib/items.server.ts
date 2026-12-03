import { eq } from "drizzle-orm";
import { data } from "react-router";
import { db, schema } from "~/db/client.server";
import { artworkPatch, findArtwork } from "~/lib/artwork.server";
import { localizeImage } from "~/lib/images.server";
import { STATUS_KEYS, type Category } from "~/lib/categories";

const str = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim()) || null;

export function readItemForm(form: FormData) {
  const title = str(form.get("title"));
  return {
    title,
    values: {
      title: title ?? "",
      subtitle: str(form.get("subtitle")),
      kind: str(form.get("kind")),
      status: STATUS_KEYS.includes(form.get("status") as any) ? String(form.get("status")) : "todo",
      year: Number(form.get("year")) || null,
      genre: str(form.get("genre")),
      imageUrl: str(form.get("imageUrl")),
      notes: str(form.get("notes")),
    },
  };
}

export function uniqueError(e: unknown, title: string) {
  if (String(e).includes("UNIQUE")) return data({ error: `"${title}" is already on this list` }, { status: 400 });
  throw e;
}

/** Look up artwork for an item and store it (keeps user-entered fields). */
export async function refreshArtwork(id: number, force = false) {
  const item = await db.select().from(schema.items).where(eq(schema.items.id, id)).get();
  if (!item) return;
  if (item.imageUrl && !force) return localizeImage(id);
  const art = await findArtwork(item);
  const patch = artworkPatch(force ? { ...item, imageUrl: null } : item, art);
  await db.update(schema.items).set(patch).where(eq(schema.items.id, id)).run();
  await localizeImage(id);
}

export type { Category };
