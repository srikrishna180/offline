import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "~/db/client.server";
import type { Item } from "~/db/schema";
import extrasFile from "~/data/extras.json";
import type { Category } from "./categories";
import { GROUPS, isPlace, length, NEW, UNKNOWN, type Card, type Picture } from "./cards";

/** Facts worked out once for the iPhone app; `npm run pictures` copies them here. */
type Extra = {
  group?: string; country?: string; state?: string;
  sharp?: boolean; lat?: number; lng?: number; approx?: boolean; minutes?: number; year?: number; cover?: boolean;
  credit?: string; standIn?: boolean; noPicture?: boolean; about?: string; noAbout?: boolean; question?: string; answer?: string;
};
export const extraOf = (id: number): Extra => (extrasFile as Record<string, Extra>)[id] ?? {};

/** The item whose photo is lent to this one, when no photo of its own was found. */
export const similarTo = (item: Item) => Number(item.imageUrl?.match(/#similar-(\d+)$/)?.[1]) || null;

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
export const reasonOf = (item: Item) => lines(item).filter((l) => !/^(http|From: |Type: |State: |Map: )/.test(l)).join(" ") || null;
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

/** The group you chose in the form wins, then the one worked out for you. */
export function groupOf(item: Item) {
  const known = GROUPS[item.category as Category] ?? [];
  return after(item, "Type: ").find((t) => known.includes(t)) ?? extraOf(item.id).group ?? NEW;
}

const SHORT: Record<string, string> = { NSW: "New South Wales", QLD: "Queensland", VIC: "Victoria", TAS: "Tasmania", WA: "Western Australia", SA: "South Australia", NT: "Northern Territory", ACT: "Australian Capital Territory" };
/** Every state we know, with its country. */
const STATES = new Map<string, string>(Object.values(SHORT).map((s) => [s, "Australia"]));
for (const x of Object.values(extrasFile as Record<string, Extra>)) if (x.state && x.country) STATES.set(x.state, x.country);

/** Country and state: worked out once, or read from "Noosa, Queensland" for what you add yourself. */
export function whereOf(item: Item): { country: string | null; state: string | null } {
  const x = extraOf(item.id), said = after(item, "State: ")[0], genre = item.genre && !["To identify", "Elsewhere"].includes(item.genre) ? item.genre : null;
  const named = genre === "Brisbane" ? "Australia" : genre;
  if (said && named) return { country: named, state: said };
  if (x.country && (!named || named === x.country)) return { country: x.country, state: x.state ?? null };
  const words = [...(areaOf(item) ?? "").split(",").reverse(), genre ?? ""].map((w) => SHORT[w.trim().toUpperCase()] ?? w.trim());
  const state = words.find((w) => STATES.has(w) && (!named || STATES.get(w) === named || STATES.has(named))) ?? (genre === "Brisbane" ? "Queensland" : null);
  return { country: state ? STATES.get(state)! : named, state };
}

/** Map position: a "Map: -26.39,153.09" note line, else the one worked out once. "~" = only the town. */
export function positionOf(item: Item): Card["place"] {
  const m = after(item, "Map: ")[0]?.match(/^(~?)(-?[\d.]+),\s*(-?[\d.]+)$/), x = extraOf(item.id);
  if (m) return { lat: Number(m[2]), lng: Number(m[3]), approx: !!m[1] };
  return x.lat != null && x.lng != null ? { lat: x.lat, lng: x.lng, approx: !!x.approx } : null;
}

export function toCard(item: Item): Card {
  const x = extraOf(item.id), place = isPlace(item), where = place ? whereOf(item) : null, reason = reasonOf(item);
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
    group: groupOf(item),
    country: where?.country ?? null,
    state: where?.state ?? null,
    groups: groupsOf(item),
    done: item.status === "done",
    ready: item.status !== "done" && groupOf(item) !== UNKNOWN && item.genre !== "To identify" && !/probably skip|not recommended/.test(reason ?? ""),
    kind, year, minutes,
    picture: pictureOf(item),
    cover: !!x.cover,
    place: place ? positionOf(item) : null,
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
