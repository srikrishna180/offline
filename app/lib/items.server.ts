import { eq } from "drizzle-orm";
import { data } from "react-router";
import { db, schema } from "~/db/client.server";
import { artworkPatch, findArtwork } from "~/lib/artwork.server";
import { localizeImage } from "~/lib/images.server";
import { STATUS_KEYS, type Category } from "~/lib/categories";
import { GROUPS } from "~/lib/cards";

const str = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim()) || null;

/** The group is kept as a "Type: …" line in the notes, so the iPhone app sees it too. */
function withGroup(notes: string | null, category: string, group: string | null) {
  const known = GROUPS[category as Category] ?? [];
  const rest = (notes ?? "").split("\n").filter((l) => !(l.trim().startsWith("Type: ") && known.includes(l.trim().slice(6))));
  if (group && known.includes(group)) rest.push(`Type: ${group}`);
  return rest.join("\n").trim() || null;
}

export function readItemForm(form: FormData, category: string) {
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
      notes: withGroup(str(form.get("notes")), category, str(form.get("group"))),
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
