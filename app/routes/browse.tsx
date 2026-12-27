import { useEffect } from "react";
import { Link, useFetcher } from "react-router";
import type { Route } from "./+types/browse";
import { allCards } from "~/lib/cards.server";
import { CATEGORIES, type Category } from "~/lib/categories";
import { listsOf, type Card } from "~/lib/cards";
import { useMine } from "~/lib/mine";
import { Icon } from "~/components/Icon";
import { ListTile, Tile } from "~/components/Tile";

export const meta = () => [{ title: "Browse · Someday" }];

const ORDER: Category[] = ["travel", "watch", "food", "books"];

export async function loader() {
  const cards = await allCards(), used = new Set<number>();
  return {
    shelves: ORDER.map((category) => {
      const own = cards.filter((c) => c.category === category);
      return { category, count: own.length, lists: listsOf(own, (c) => c.group, (list) => ({ category, list }), used).map(({ cards: _, ...l }) => l) };
    }),
  };
}

export default function Browse({ loaderData }: Route.ComponentProps) {
  const { kept } = useMine(), mine = useFetcher<{ cards: Card[] }>(), ids = kept.slice(0, 40).join();
  useEffect(() => { if (ids) mine.load(`/cards?ids=${ids}`); }, [ids]);
  const wanted = ids ? (mine.data?.cards ?? []) : [];
  return (
    <main className="pt-20 pb-36 md:pt-28">
      <h1 className="edge text-hero font-bold">Browse</h1>
      <div className="mt-6 grid gap-10 *:min-w-0">
        {wanted.length > 0 && (
          <section>
            <h2 className="edge mb-3.5 text-[1.375rem] font-bold">You want these</h2>
            <div className="shelf">{wanted.map((c) => <Tile key={c.id} card={c} className="w-36" />)}</div>
          </section>
        )}
        {loaderData.shelves.map(({ category, count, lists }) => (
          <section key={category}>
            <h2 className="edge mb-3.5 text-[1.375rem] font-bold">
              <Link to={`/${category}`} viewTransition prefetch="intent" className="flex min-h-11 items-center gap-1 rounded-lg">
                {CATEGORIES[category].label}<Icon name="right" className="size-5 text-soft" />
                <span className="ml-auto text-[1.0625rem] font-normal text-soft">{count}<span className="sr-only"> saved</span></span>
              </Link>
            </h2>
            <div className="shelf">{lists.map((l) => <ListTile key={l.name} list={l} />)}</div>
          </section>
        ))}
      </div>
    </main>
  );
}
