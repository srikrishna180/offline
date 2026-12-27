import { useDeferredValue, useMemo } from "react";
import { useSearchParams, type ShouldRevalidateFunctionArgs } from "react-router";
import type { Route } from "./+types/search";
import { aboutOf, allItems, toCard } from "~/lib/cards.server";
import { Icon } from "~/components/Icon";
import { TileGrid } from "~/components/Tile";

export const meta = () => [{ title: "Search · Someday" }];

export async function loader() {
  const cards = (await allItems()).map((item) => {
    const c = toCard(item);
    return { ...c, text: [item.title, item.subtitle, item.genre, item.notes?.replace(/https?:\S+/g, ""), aboutOf(item), c.kind].filter(Boolean).join(" ").toLowerCase() };
  });
  return { cards };
}
export const shouldRevalidate = ({ currentUrl, nextUrl, formMethod, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs) =>
  !formMethod && currentUrl.pathname === nextUrl.pathname && currentUrl.search !== nextUrl.search ? false : defaultShouldRevalidate;

/** Ready-made wishes: any of these words, in one list. */
const WISHES = [
  { label: "Somewhere calm near water", icon: "travel", category: "travel", any: /\b(beach|lake|lagoon|river|pools?|bay|island)\b/ },
  { label: "Ramen or noodles", icon: "food", category: "food", any: /ramen|noodle|udon|laksa/ },
  { label: "A feel-good film", icon: "watch", category: "watch", any: /feel-good|comedy/ },
  { label: "A waterfall for a day trip", icon: "travel", category: "travel", any: /waterfall|\bfalls\b/ },
  { label: "A book about habits", icon: "books", category: "books", any: /habit/ },
  { label: "Coffee and something sweet", icon: "food", category: "food", any: /pastr|patisserie|cake|gelat|donut|doughnut|dessert/ },
];

export default function Search({ loaderData: { cards } }: Route.ComponentProps) {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "", late = useDeferredValue(q);
  const set = (v: string) => setParams(v ? { q: v } : {}, { replace: true, preventScrollReset: true });
  const found = useMemo(() => {
    const words = late.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return null;
    const wish = WISHES.find((w) => w.label === late);
    const hits = wish ? cards.filter((c) => c.category === wish.category && wish.any.test(c.text)) : cards.filter((c) => words.every((w) => c.text.includes(w)));
    const score = (c: (typeof cards)[number]) => (c.title.toLowerCase().startsWith(words[0]) ? 4 : c.title.toLowerCase().includes(words[0]) ? 2 : 0) + (c.picture?.sharp ? 1 : 0) - (c.done ? 3 : 0);
    return hits.sort((a, b) => score(b) - score(a)).slice(0, 120);
  }, [late, cards]);

  return (
    <main className="edge pt-20 pb-36 md:pt-28">
      <h1 className="text-hero font-bold">Search</h1>
      <div role="search" className="relative mt-4 max-w-xl">
        <Icon name="search" className="absolute top-1/2 left-4 size-5 -translate-y-1/2 text-soft" />
        <input type="search" value={q} onChange={(e) => set(e.target.value)} aria-label="Search all your lists" placeholder="A name, a place, a word" autoComplete="off" enterKeyHint="search" className="field rounded-full! pl-12!" />
      </div>
      <p className="sr-only" role="status">{found ? `${found.length} found` : ""}</p>
      {found === null ? (
        <section className="mt-8 max-w-xl">
          <h2 className="mb-3 text-[1.375rem] font-bold">Try a wish</h2>
          <div className="grid gap-3">
            {WISHES.map((w) => <button key={w.label} type="button" onClick={() => set(w.label)} className="btn justify-start!"><Icon name={w.icon} />{w.label}</button>)}
          </div>
        </section>
      ) : found.length ? <div className="mt-8"><TileGrid cards={found} /></div> : (
        <div className="mt-10"><h2 className="text-[1.375rem] font-bold">Nothing for “{late}”</h2><p className="mt-1 text-soft">Try one word less.</p></div>
      )}
    </main>
  );
}
