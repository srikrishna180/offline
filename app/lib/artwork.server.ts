/**
 * Finds cover art + metadata for an item using free, keyless APIs:
 *   books  → Open Library (fallback: Wikipedia)
 *   movies → Wikipedia
 *   series → TVmaze
 */
import type { Item } from "~/db/schema";

export type Artwork = {
  imageUrl: string;
  title?: string;
  year?: number | null;
  genre?: string | null;
  description?: string | null;
  subtitle?: string | null;
};

const UA = { "User-Agent": "my-lists-app/1.0" };

async function getJson<T = any>(url: string, tries = 3): Promise<T | null> {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(15_000) });
      if (res.ok) return (await res.json()) as T;
      if (res.status !== 429 && res.status < 500) return null;
    } catch {}
    await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
  }
  return null;
}

const stripHtml = (s?: string | null) => s?.replace(/<[^>]+>/g, "").trim() || null;
/** "Vanilla Sky (2001)" → { name: "Vanilla Sky", year: 2001 } */
function splitYear(title: string) {
  const m = title.match(/^(.*?)\s*\((\d{4})\)\s*$/);
  return m ? { name: m[1], year: Number(m[2]) } : { name: title, year: null };
}

async function wikipedia(query: string, mustMatch?: RegExp): Promise<Artwork | null> {
  const search = await getJson<any>(
    `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=3&srsearch=${encodeURIComponent(query)}`,
  );
  for (const hit of search?.query?.search ?? []) {
    const page = await getJson<any>(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hit.title.replace(/ /g, "_"))}`,
    );
    if (!page?.thumbnail?.source) continue;
    if (mustMatch && !mustMatch.test(page.description ?? "")) continue;
    const img = (page.originalimage?.source ?? page.thumbnail.source).split("?")[0];
    return {
      imageUrl: img,
      title: page.title,
      year: Number(page.description?.match(/\b(19|20)\d{2}\b/)?.[0]) || null,
      description: page.extract ?? null,
    };
  }
  return null;
}

const words = (s: string) =>
  new Set(s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));
const STOP = new Set(["the", "and", "for", "with", "how", "your", "you", "from", "that", "what", "why"]);
/** True when most significant words of `wanted` appear in `found`. */
function titleMatches(wanted: string, found: string) {
  const w = words(wanted);
  if (!w.size) return wanted.trim().toLowerCase() === found.trim().toLowerCase();
  const f = words(found);
  let hit = 0;
  for (const x of w) if (f.has(x)) hit++;
  return hit / w.size >= 0.6;
}

async function book(item: Pick<Item, "title" | "subtitle">): Promise<Artwork | null> {
  const main = item.title.split(":")[0].trim();
  const params = new URLSearchParams({ title: main, fields: "title,author_name,cover_i,first_publish_year,subject", limit: "5" });
  if (item.subtitle) params.set("author", item.subtitle);
  const res = await getJson<any>(`https://openlibrary.org/search.json?${params}`);
  const doc = res?.docs?.find((d: any) => d.cover_i && titleMatches(main, d.title ?? ""));
  if (doc) {
    return {
      imageUrl: `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`,
      year: doc.first_publish_year ?? null,
      subtitle: doc.author_name?.[0] ?? null,
      genre: doc.subject?.[0] ?? null,
    };
  }
  const wiki = await wikipedia(`${main} book`, /book|novel|memoir/i);
  return wiki && wiki.title && titleMatches(main, wiki.title) ? wiki : null;
}

async function series(title: string): Promise<Artwork | null> {
  const show = await getJson<any>(`https://api.tvmaze.com/singlesearch/shows?q=${encodeURIComponent(title)}`);
  if (!show?.image) return null;
  return {
    imageUrl: show.image.original ?? show.image.medium,
    year: Number(show.premiered?.slice(0, 4)) || null,
    genre: show.genres?.join(", ") || null,
    description: stripHtml(show.summary),
  };
}

async function movie(title: string, knownYear?: number | null): Promise<Artwork | null> {
  const { name, year: titleYear } = splitYear(title);
  const year = knownYear ?? titleYear;
  const art = await wikipedia(`${name} ${year ?? ""} film`, /film|movie/i);
  if (!art || !titleMatches(name, (art.title ?? "").replace(/\(.*?\)/g, ""))) return null;
  if (year && art.year && Math.abs(art.year - year) > 1) return null;
  return art;
}

/**
 * Places: the page must be about the place itself. Otherwise use a photo of
 * where it is (suburb / city / region) — image only, no description or year.
 */
async function place(item: Pick<Item, "category" | "title" | "subtitle">): Promise<Artwork | null> {
  const own = await wikipedia(item.title);
  if (own?.title && titleMatches(item.title, own.title)) return { ...own, year: null };
  const where = item.subtitle?.split(" · ")[0].split(/\s*[,/]\s*/).find((w) => w && !/^~|km$/.test(w));
  if (!where) return null;
  const area = await wikipedia(where, /city|town|suburb|village|region|state|prefecture|island|district|province|country|area|locality/i);
  return area ? { imageUrl: area.imageUrl } : null;
}

/** Apple Books cover (keyless iTunes Search API), upscaled to 600px. */
async function appleBook(item: Pick<Item, "title" | "subtitle">): Promise<Artwork | null> {
  const main = item.title.replace(/\(.*?\)/g, "").split(":")[0].trim();
  const term = [main, item.subtitle].filter(Boolean).join(" ");
  const res = await getJson<any>(`https://itunes.apple.com/search?media=ebook&limit=5&term=${encodeURIComponent(term)}`);
  const hit = res?.results?.find((r: any) => r.artworkUrl100 && titleMatches(main, r.trackName ?? ""));
  if (!hit) return null;
  return {
    imageUrl: hit.artworkUrl100.replace(/\/\d+x\d+bb\./, "/600x900bb."),
    subtitle: hit.artistName ?? null,
    year: Number(hit.releaseDate?.slice(0, 4)) || null,
  };
}

/**
 * The photo from the Instagram post the item was saved from (first link in
 * its notes). This is what you actually saw, so it's the most recognisable.
 */
async function instagram(notes: string | null): Promise<Artwork | null> {
  const url = notes?.match(/https:\/\/www\.instagram\.com\/(?:p|reel)\/[\w-]+/)?.[0];
  if (!url) return null;
  try {
    const res = await fetch(`${url}/`, { headers: { "User-Agent": "Mozilla/5.0" } });
    const html = res.ok ? await res.text() : "";
    const img = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
    return img ? { imageUrl: img.replace(/&amp;/g, "&") } : null;
  } catch {
    return null;
  }
}

type Lookup = Pick<Item, "category" | "kind" | "title" | "subtitle" | "year"> & { notes?: string | null };

async function firstOf(...tries: (() => Promise<Artwork | null>)[]) {
  for (const t of tries) {
    const art = await t();
    if (art?.imageUrl) return art;
  }
  return null;
}

export async function findArtwork(item: Lookup) {
  const ig = () => instagram(item.notes ?? null);
  if (item.category === "books") return firstOf(() => appleBook(item), () => book(item), ig);
  if (item.category === "watch") {
    return item.kind === "series"
      ? firstOf(() => series(item.title), () => movie(item.title, item.year), ig)
      : firstOf(() => movie(item.title, item.year), () => series(item.title), ig);
  }
  if (item.category === "travel") {
    // A landmark's own Wikipedia photo, else the saved post, else the area.
    return firstOf(async () => {
      const own = await wikipedia(item.title);
      return own?.title && titleMatches(item.title, own.title) ? { ...own, year: null } : null;
    }, ig, () => place(item));
  }
  if (item.category === "food") return firstOf(ig, () => place(item));
  return null;
}

/** Fields to write back to the DB; keeps any values the user already set. */
export function artworkPatch(item: Item, art: Artwork | null) {
  return {
    imageUrl: art?.imageUrl ?? "",
    year: item.year ?? art?.year ?? null,
    genre: item.genre ?? art?.genre ?? null,
    description: item.description ?? art?.description ?? null,
    subtitle: item.subtitle ?? art?.subtitle ?? null,
  };
}
