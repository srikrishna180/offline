import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "~/db/client.server";
import type { Item } from "~/db/schema";
import extrasFile from "~/data/extras.json";
import type { Category } from "./categories";
import { isPlace, length, type Card, type Picture } from "./cards";

/** Facts worked out once for the iPhone app; `npm run pictures` copies them here. */
type Extra = {
  sharp?: boolean; lat?: number; lng?: number; approx?: boolean; minutes?: number; year?: number; cover?: boolean;
  credit?: string; standIn?: boolean; noPicture?: boolean; about?: string; noAbout?: boolean; question?: string; answer?: string;
};
export const extraOf = (id: number): Extra => (extrasFile as Record<string, Extra>)[id] ?? {};

/** The sharp picture, unless the item has a picture you chose yourself. */
export function pictureOf(item: Item): Picture | null {
  const x = extraOf(item.id), own = !!item.imageUrl && !item.imageUrl.includes(`/${item.id}-`);
  if (x.sharp && !own) return { src: `/images/sharp/${item.id}.webp`, small: `/images/sharp/${item.id}-s.webp`, sharp: true };
  if (!item.imageUrl || (x.noPicture && !own)) return null;
  return { src: item.imageUrl, small: item.imageUrl, sharp: false };
}

const lines = (item: Item) => (item.notes ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
const after = (item: Item, key: string) => lines(item).filter((l) => l.startsWith(key)).map((l) => l.slice(key.length));

/** Why you saved it, in your own words. */
export const reasonOf = (item: Item) => lines(item).filter((l) => !/^(http|From: |Type: )/.test(l)).join(" ") || null;
export const sourceOf = (item: Item) => lines(item).find((l) => /^https?:\/\//.test(l)) ?? null;
/** "West End" out of "West End · ~3 km". */
export const areaOf = (item: Item) => {
  const part = (item.subtitle ?? "").split(" · ")[0];
  return part && !part.startsWith("~") ? part : null;
};
export const aboutOf = (item: Item) => {
  const x = extraOf(item.id);
  return x.noAbout ? null : (x.about ?? (item.description?.trim() || null));
};

function groupsOf(item: Item) {
  const out = after(item, "Type: ");
  for (const name of after(item, "From: ")) if (!/^(Added from|Notes)/.test(name) && name !== "Instagram saves") out.push(name);
  if (isPlace(item) && item.genre && !["To identify", "Elsewhere"].includes(item.genre)) out.push(item.category === "food" ? `Eating in ${item.genre}` : item.genre);
  return out;
}

export function toCard(item: Item): Card {
  const x = extraOf(item.id), place = isPlace(item), reason = reasonOf(item);
  const year = x.year ?? item.year, minutes = x.minutes ?? null;
  const kind = item.kind === "series" ? "Series" : item.kind === "movie" ? "Film" : null;
  const facts = [kind, year, minutes && length(minutes)].filter(Boolean).join(" · ");
  return {
    id: item.id,
    category: item.category as Category,
    title: item.title,
    line: place ? (areaOf(item) ?? item.genre) : item.category === "books" ? item.subtitle : year ? String(year) : null,
    hook: reason ?? (item.category === "books" ? (item.subtitle ? `By ${item.subtitle}` : "A book you saved") : place ? (areaOf(item) ?? item.genre ?? "A place you saved") : facts),
    question: x.question ?? null,
    groups: groupsOf(item),
    done: item.status === "done",
    ready: item.status !== "done" && item.genre !== "To identify" && !/probably skip|not recommended/.test(reason ?? ""),
    kind, year, minutes,
    picture: pictureOf(item),
    cover: !!x.cover,
    place: place && x.lat != null && x.lng != null ? { lat: x.lat, lng: x.lng, approx: !!x.approx } : null,
    createdAt: item.createdAt.getTime(),
  };
}

export async function allItems(category?: Category) {
  return db.select().from(schema.items)
    .where(category ? and(eq(schema.items.category, category), isNull(schema.items.deletedAt)) : isNull(schema.items.deletedAt)).all();
}
export const allCards = async (category?: Category) => (await allItems(category)).map(toCard);

/** Interest first, with some luck, so the list is different every time. */
export function rank(cards: Card[], luck = 1.1) {
  const score = (c: Card) =>
    Math.random() * luck + (c.picture?.sharp ? 0.8 : c.picture ? 0 : -1.8) + (c.question ? 0.6 : 0) + (isPlace(c) && !c.groups.some((g) => /Brisbane/.test(g)) ? -0.4 : 0);
  return cards.filter((c) => c.ready).map((c) => [score(c), c] as const).sort((a, b) => b[0] - a[0]).map(([, c]) => c);
}
