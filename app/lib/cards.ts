import type { Category } from "./categories";

/** What a picture tile, a Today card and the search need to know of an item. */
export type Card = {
  id: number;
  category: Category;
  title: string;
  /** One fact under the name: author, year or area. */
  line: string | null;
  /** Why you saved it, or the nearest thing to it. */
  hook: string;
  question: string | null;
  groups: string[];
  done: boolean;
  ready: boolean;
  kind: string | null;
  year: number | null;
  minutes: number | null;
  picture: Picture | null;
  /** Good enough to stand for a whole list. */
  cover: boolean;
  place: { lat: number; lng: number; approx: boolean } | null;
  createdAt: number;
};
export type Picture = { src: string; small: string; sharp: boolean };

export const isPlace = (c: { category: string }) => c.category === "travel" || c.category === "food";
export const length = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`);
export const itemPath = (c: { category: string; id: number }) => `/${c.category}/${c.id}`;

export type List = { name: string; category: Category; count: number; done: number; cover: Card | null };

/** Named lists of one category, biggest first. */
export function listsOf(category: Category, cards: Card[], used = new Set<number>()): List[] {
  const byName = new Map<string, Card[]>();
  for (const c of cards) for (const g of new Set(c.groups)) byName.set(g, [...(byName.get(g) ?? []), c]);
  const lists = [...byName].filter(([, l]) => l.length >= 3).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const covers = new Map<string, Card | null>();
  // Small lists choose first: they have the fewest pictures. Never the same picture twice.
  for (const [name, all] of [...lists].reverse()) {
    const fresh = all.filter((c) => !used.has(c.id));
    const best =
      fresh.find((c) => c.picture?.sharp && c.cover) ?? fresh.find((c) => c.picture?.sharp) ??
      all.find((c) => c.picture?.sharp) ?? fresh.find((c) => c.picture) ?? all[0];
    covers.set(name, best);
    used.add(best.id);
  }
  return lists.map(([name, l]) => ({ name, category, count: l.length, done: l.filter((c) => c.done).length, cover: covers.get(name) ?? null }));
}

type Mix = [Category, number][];
function mixFor(now: Date): Mix {
  const h = now.getHours(), weekend = [0, 6].includes(now.getDay());
  if (h >= 5 && h < 11) return weekend ? [["food", 4], ["travel", 4], ["books", 1], ["watch", 1]] : [["food", 4], ["books", 3], ["travel", 2], ["watch", 1]];
  if (h >= 11 && h < 17) return weekend ? [["travel", 4], ["food", 3], ["books", 2], ["watch", 1]] : [["food", 3], ["travel", 3], ["books", 2], ["watch", 2]];
  if (h >= 17 && h < 21) return [["watch", 4], ["food", 3], ["travel", 2], ["books", 1]];
  return [["watch", 5], ["books", 3], ["travel", 2]];
}

/** About ten cards, a mix of all lists for this time of day. `pool` is already in order of interest. */
export function deal(pool: Card[], skip: (id: number) => boolean, now = new Date()): Card[] {
  const piles = mixFor(now).map(([category, count]) => pool.filter((c) => c.category === category && !skip(c.id)).slice(0, count));
  const deck: Card[] = [];
  let last: string | null = null;
  while (piles.some((p) => p.length)) {
    const full = piles.filter((p) => p.length);
    const other = full.filter((p) => p[0].category !== last);
    const pile = (other.length ? other : full).reduce((a, b) => (b.length > a.length ? b : a));
    const card = pile.shift()!;
    last = card.category;
    deck.push(card);
  }
  const first = deck.findIndex((c) => c.picture?.sharp);
  if (first > 0) [deck[0], deck[first]] = [deck[first], deck[0]];
  return deck;
}

export const MOODS = [
  { key: "good", label: "Feel good", icon: "heart", group: "Feel-good" },
  { key: "mind", label: "Mind-bending", icon: "swirl", group: "Mind-Bending" },
  { key: "inspired", label: "Get inspired", icon: "flame", group: "Entrepreneurs" },
  { key: "surprise", label: "Surprise me", icon: "dice", group: "" },
] as const;

/** Google Maps. By name when only the area is known, so it finds the door. */
export function mapsURL(c: { title: string; line?: string | null; region?: string | null; place: Card["place"] }) {
  if (c.place && !c.place.approx) return `https://www.google.com/maps/dir/?api=1&destination=${c.place.lat},${c.place.lng}`;
  const words = [c.title, c.line, c.region === "Brisbane" ? "Queensland" : c.region].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(words)}`;
}
