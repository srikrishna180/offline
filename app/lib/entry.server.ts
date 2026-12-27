/**
 * Automatic entry: checks what Claude worked out, finds the map position and a
 * picture, and puts each thing in its place. Wrong or double entries are
 * refused with a reason, so Claude can repair them by itself.
 */
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "~/db/client.server";
import type { Item } from "~/db/schema";
import { findArtwork } from "./artwork.server";
import { countryOf, GROUPS, isPlace, itemPath, stateOf } from "./cards";
import { extraOf, similarTo, toCard } from "./cards.server";
import { isCategory, type Category } from "./categories";

export type Entry = {
  category?: string; title?: string; group?: string; by?: string; kind?: string; year?: number;
  town?: string; state?: string; country?: string; latitude?: number; longitude?: number;
  why?: string; about?: string; link?: string; picture?: string;
};
/** So one call stays well under the 30 seconds the website may take. */
export const MOST = 5;
const SITE = "https://someday.srikrishna.au";
/** Countries whose places are sorted by state here. */
const WITH_STATES = ["Australia", "India", "Japan", "New Zealand", "Indonesia", "Switzerland", "United States", "Canada", "Italy", "Spain", "United Kingdom", "Germany", "France"];
const LIST_TITLE = /^(top|best)\s+\d+|\b\d+\s+(best|top|must|places|things|spots|books|films|movies|caf[eé]s|restaurants)\b|\b(places|things|spots) to\b|\bitinerary\b/i;

const one = (s: unknown, max = 200) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "") || null;
const url = (s: unknown) => { const v = one(s, 1000); return v && /^https:\/\/[^\s]+$/.test(v) ? v : null; };
const plain = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\b(the|a|an|cafe|restaurant)\b/g, "").replace(/\s+/g, " ").trim();

const all = (category?: Category) => db.select().from(schema.items)
  .where(category ? and(eq(schema.items.category, category), isNull(schema.items.deletedAt)) : isNull(schema.items.deletedAt)).all();

const describe = (item: Item) => {
  const c = toCard(item), at = isPlace(c) ? ` · ${stateOf(c)}, ${countryOf(c)}` : "";
  return `#${item.id} ${item.title}${item.subtitle ? ` (${item.subtitle})` : ""} · ${item.category} · ${c.group}${at} · ${item.status === "done" ? "done" : "saved"} · ${SITE}${itemPath(c)}`;
};

export async function find(q: { words?: string; category?: string; country?: string; state?: string; group?: string }) {
  const words = plain(q.words ?? "").split(" ").filter(Boolean), same = (a?: string | null, b?: string) => !b || a?.toLowerCase() === b.trim().toLowerCase();
  const hits = (await all(isCategory(q.category) ? q.category : undefined)).filter((i) => {
    const c = toCard(i), text = plain([i.title, i.subtitle, i.notes, c.group, c.state, c.country].filter(Boolean).join(" "));
    return same(c.country, q.country) && same(c.state, q.state) && same(c.group, q.group) && words.every((w) => text.includes(w));
  });
  return hits.length ? `${hits.length} found${hits.length > 40 ? ", the first 40" : ""}:\n${hits.slice(0, 40).map(describe).join("\n")}` : "Nothing found.";
}

/** Position from OpenStreetMap: the place itself, else its town. */
async function locate(e: Entry): Promise<string | null> {
  const ask = async (q: string) => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`, { headers: { "User-Agent": "PersonalListApp/1.0 (private use)" }, signal: AbortSignal.timeout(4000) });
      const hit = res.ok ? ((await res.json()) as { lat: string; lon: string }[])[0] : null;
      return hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null;
    } catch { return null; }
  };
  const area = [e.town, e.state, e.country].map((x) => one(x)).filter(Boolean);
  const town = area.length ? await ask(area.join(", ")) : null;
  await new Promise((r) => setTimeout(r, 1100)); // their rule: one question a second
  const exact = await ask([one(e.title), ...area].join(", "));
  const far = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180)) > 2;
  if (exact && !(town && one(e.town) && far(exact, town))) return `${exact.lat.toFixed(5)},${exact.lng.toFixed(5)}`;
  const { latitude: lat, longitude: lng } = e;
  // Claude's own position counts only as "about here", and only close to the town.
  if (typeof lat === "number" && typeof lng === "number" && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (!town || !far({ lat, lng }, town))) return `~${lat.toFixed(5)},${lng.toFixed(5)}`;
  return town ? `~${town.lat.toFixed(5)},${town.lng.toFixed(5)}` : null;
}

/** A checked photo of the same kind of food, the least used one first. Shown as "similar". */
function similar(rows: Item[], group: string) {
  const uses = new Map<number, number>();
  for (const r of rows) { const id = similarTo(r); if (id) uses.set(id, (uses.get(id) ?? 0) + 1); }
  const able = rows.filter((r) => extraOf(r.id).group === group && extraOf(r.id).sharp && extraOf(r.id).standIn).sort((a, b) => (uses.get(a.id) ?? 0) - (uses.get(b.id) ?? 0) || b.id - a.id);
  return able[0] ? `${SITE}/images/sharp/${able[0].id}.webp#similar-${able[0].id}` : null;
}

/** Wikimedia originals are huge: ask for a phone-sized one. */
const sized = (u: string) => u.replace(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?\w\/\w\w\/([^/?]+).*$/, "https://commons.wikimedia.org/wiki/Special:FilePath/$1?width=1280");
async function isPicture(u: string) {
  try {
    const res = await fetch(u, { headers: { "User-Agent": "PersonalListApp/1.0 (private use)" }, signal: AbortSignal.timeout(4000) });
    await res.body?.cancel();
    return res.ok && !!res.headers.get("content-type")?.startsWith("image/");
  } catch { return false; }
}

function problems(e: Entry): string[] {
  const out: string[] = [], title = one(e.title);
  if (!isCategory(e.category)) return ["category must be travel, food, books or watch"];
  if (!title) out.push("title is missing");
  else if (isPlace({ category: e.category }) && LIST_TITLE.test(title)) out.push("the title is a list; add each place in it as its own entry");
  if (!GROUPS[e.category].includes(e.group ?? "")) out.push(`group must be one of: ${GROUPS[e.category].join(" | ")}`);
  if (isPlace({ category: e.category })) {
    if (!one(e.country)) out.push("country is missing");
    if (WITH_STATES.includes(one(e.country) ?? "") && !one(e.state)) out.push("state is missing; look it up, full name");
    if (e.state && /^[A-Z]{2,3}$/.test(e.state.trim())) out.push("write the state in full, such as Queensland");
  } else if (!one(e.by) && e.category === "books") out.push("by (the author) is missing");
  if (e.category === "watch" && !["movie", "series"].includes(e.kind ?? "")) out.push("kind must be movie or series");
  return out;
}

function valuesOf(e: Entry, category: Category) {
  const place = isPlace({ category });
  const notes = [one(e.why, 400), url(e.link), `Type: ${e.group}`, place && one(e.state) && `State: ${one(e.state)}`];
  return {
    title: one(e.title)!,
    subtitle: place ? [one(e.town), one(e.state)].filter((x, i, a) => x && a.indexOf(x) === i).join(", ") || null : one(e.by),
    kind: category === "watch" ? e.kind! : null,
    year: Number.isInteger(e.year) ? e.year! : null,
    genre: place ? one(e.country) : null,
    description: one(e.about, 1200),
    notes: notes.filter(Boolean).join("\n"),
  };
}

export async function add(entries: Entry[]) {
  const out: string[] = [];
  for (const e of entries.slice(0, MOST)) {
    const name = one(e.title) ?? "(no title)", wrong = problems(e);
    if (wrong.length) { out.push(`NOT SAVED ${name}: ${wrong.join("; ")}`); continue; }
    const category = e.category as Category, place = isPlace({ category });
    const rows = await db.select().from(schema.items).where(eq(schema.items.category, category)).all();
    // The same name in another town is another place.
    const twin = rows.find((r) => !r.deletedAt && plain(r.title) === plain(name) && (r.title === name || !place || !toCard(r).state || toCard(r).state === one(e.state)));
    if (twin) { out.push(`ALREADY THERE ${describe(twin)}`); continue; }

    const values = valuesOf(e, category);
    const lookup = async () => {
      const given = url(e.picture);
      if (given && (await isPicture(given))) return { imageUrl: given, year: null, description: null };
      if (category === "food") return null; // the lookup only knows suburbs; a similar dish looks better
      // Without the post's own picture: those links stop working after some days.
      const found = findArtwork({ category, kind: values.kind, title: values.title, subtitle: values.subtitle, year: values.year, notes: null }).catch(() => null);
      return Promise.race([found, new Promise<null>((done) => setTimeout(done, 7000, null))]);
    };
    const [map, art] = await Promise.all([place ? locate(e) : null, lookup()]);
    if (map) values.notes += `\nMap: ${map}`;
    values.year ??= art?.year ?? null;
    values.description ??= art?.description ?? null;
    const real = art?.imageUrl || null, picture = real ?? (category === "food" ? similar(rows, e.group!) : null);
    const row = { ...values, imageUrl: picture ? sized(picture) : "" };
    const hidden = rows.find((r) => r.deletedAt && r.title === name);
    const id = hidden ? hidden.id : (await db.insert(schema.items).values({ ...row, category }).returning({ id: schema.items.id }).get())!.id;
    if (hidden) await db.update(schema.items).set({ ...row, deletedAt: null, status: "todo", rating: null }).where(eq(schema.items.id, id)).run();
    const saved = (await db.select().from(schema.items).where(eq(schema.items.id, id)).get())!;
    out.push(`SAVED ${describe(saved)}${real ? "" : ` · no photo of it found${picture ? ", so a similar one is shown" : ""}; search the web for a beautiful free one (such as Wikimedia Commons or Unsplash) and send its file link with correct`}${place && !values.notes.includes("Map: ") ? " · no map position found" : ""}`);
  }
  if (entries.length > MOST) out.push(`Only the first ${MOST} were handled. Send the other ${entries.length - MOST} in a new call.`);
  return out.join("\n") || "Nothing to add.";
}

export async function correct(id: number, change: Entry) {
  const item = await db.select().from(schema.items).where(and(eq(schema.items.id, id), isNull(schema.items.deletedAt))).get();
  if (!item) return `NOT CHANGED: there is no item #${id}. Use find first.`;
  const category = item.category as Category, place = isPlace({ category }), c = toCard(item);
  if (change.group && !GROUPS[category].includes(change.group)) return `NOT CHANGED: group must be one of: ${GROUPS[category].join(" | ")}`;
  const set: Partial<typeof schema.items.$inferInsert> = {};
  const lines = new Map<string, string>();
  if (one(change.title)) set.title = one(change.title)!;
  if (one(change.about)) set.description = one(change.about, 1200);
  if (Number.isInteger(change.year)) set.year = change.year;
  if (!place && one(change.by)) set.subtitle = one(change.by);
  if (change.group) lines.set("Type: ", change.group);
  const moved = place && [change.town, change.state, change.country].some((x) => one(x));
  if (moved) {
    const country = one(change.country) ?? c.country, state = one(change.state) ?? (one(change.country) && one(change.country) !== c.country ? null : c.state);
    if (WITH_STATES.includes(country ?? "") && !state) return "NOT CHANGED: state is missing";
    const town = one(change.town);
    set.genre = country;
    if (town) set.subtitle = [town, state].filter((x, i, a) => x && a.indexOf(x) === i).join(", ");
    lines.set("State: ", state ?? "");
    lines.set("Map: ", (await locate({ title: set.title ?? item.title, town: town ?? undefined, state: state ?? undefined, country: country ?? undefined })) ?? "");
  }
  if (change.picture) {
    const p = url(change.picture);
    if (!p || !(await isPicture(p))) return "NOT CHANGED: that picture link does not open as a picture";
    set.imageUrl = sized(p);
  }
  let notes = (item.notes ?? "").split("\n").filter((l) => ![...lines.keys()].some((k) => l.trim().startsWith(k) && (k !== "Type: " || GROUPS[category].includes(l.trim().slice(6)))));
  if (one(change.why, 400)) notes = [one(change.why, 400)!, ...notes.filter((l) => /^(http|From: |Type: |State: |Map: )/.test(l.trim()))];
  for (const [k, v] of lines) if (v) notes.push(k + v);
  const text = notes.join("\n").trim() || null;
  if (text !== item.notes) set.notes = text;
  if (!Object.keys(set).length) return "NOT CHANGED: nothing to change was given.";
  try {
    await db.update(schema.items).set(set).where(eq(schema.items.id, id)).run();
  } catch (e) {
    if (String(e).includes("UNIQUE") || String((e as Error).cause).includes("UNIQUE")) return `NOT CHANGED: "${set.title}" is already on this list.`;
    throw e;
  }
  return `CHANGED ${describe((await db.select().from(schema.items).where(eq(schema.items.id, id)).get())!)}`;
}
