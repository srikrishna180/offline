import { Link } from "react-router";
import { isNull, sql } from "drizzle-orm";
import type { Route } from "./+types/home";
import { db, schema } from "~/db/client.server";
import { CATEGORIES, CATEGORY_KEYS, type Category } from "~/lib/categories";
import { Cover } from "~/components/Cover";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Someday" }];
}

export async function loader() {
  const counts = await db
    .select({
      category: schema.items.category,
      total: sql<number>`count(*)`,
      done: sql<number>`sum(case when ${schema.items.status} = 'done' then 1 else 0 end)`,
    })
    .from(schema.items)
    .where(isNull(schema.items.deletedAt))
    .groupBy(schema.items.category)
    .all();
  const covers = Object.fromEntries(
    await Promise.all(CATEGORY_KEYS.map(async (c) => [
      c,
      await db
        .select({ id: schema.items.id, title: schema.items.title, imageUrl: schema.items.imageUrl })
        .from(schema.items)
        .where(sql`${schema.items.category} = ${c} and ${schema.items.imageUrl} <> '' and ${schema.items.deletedAt} is null`)
        .orderBy(sql`random()`)
        .limit(5)
        .all(),
    ])),
  ) as Record<Category, { id: number; title: string; imageUrl: string | null }[]>;
  return { counts: Object.fromEntries(counts.map((r) => [r.category, r])), covers };
}

const TILE_STYLE: Record<Category, string> = {
  books: "bg-gradient-to-br from-[#f3e7d3] to-[#e2cfae] text-[#3b2a17]",
  watch: "bg-gradient-to-br from-[#1b1b1f] to-black text-white",
  travel: "bg-gradient-to-br from-sky-400 to-indigo-600 text-white",
  food: "bg-gradient-to-br from-orange-400 to-rose-500 text-white",
};

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <main className="mx-auto max-w-7xl px-4 pb-24 pt-10 sm:px-8">
      <h1 className="animate-rise font-display text-4xl font-bold tracking-tight sm:text-5xl">Library</h1>
      <p className="mt-2 animate-rise text-neutral-500 [animation-delay:60ms]">Everything you want to read, watch, visit and taste.</p>

      <div className="mt-10 grid gap-5 sm:grid-cols-2">
        {CATEGORY_KEYS.map((key, i) => {
          const c = CATEGORIES[key];
          const count = loaderData.counts[key];
          const covers = loaderData.covers[key];
          return (
            <Link
              key={key}
              to={`/${key}`}
              viewTransition
              style={{ animationDelay: `${100 + i * 70}ms` }}
              className={`group relative flex h-72 animate-rise overflow-hidden rounded-[28px] p-7 shadow-sm ring-1 ring-black/5 transition duration-500 ease-[var(--ease-apple)] hover:-translate-y-1 hover:shadow-2xl ${TILE_STYLE[key]}`}
            >
              <div className="relative z-10 flex h-full flex-col">
                {covers.length === 0 && <span className="text-3xl">{c.emoji}</span>}
                <h2 className="mt-auto font-display text-2xl font-bold tracking-tight">{c.label}</h2>
                <p className="text-sm opacity-70">
                  {count ? `${count.total} items · ${count.done ?? 0} ${c.statusLabels.done.toLowerCase()}` : "Nothing yet"}
                </p>
              </div>
              {/* Fanned covers */}
              <div className="absolute right-6 top-6 flex items-start">
                {covers.slice(0, 4).map((it, j) => (
                  <div
                    key={it.id}
                    style={{ transform: `rotate(${(j - 1.5) * 6}deg) translateY(${Math.abs(j - 1.5) * 8}px)` }}
                    className="-ml-12 w-20 transition duration-500 ease-[var(--ease-apple)] first:ml-0 group-hover:!rotate-0 group-hover:!translate-y-0 sm:w-24"
                  >
                    <Cover
                      src={it.imageUrl}
                      title={it.title}
                      variant={key === "books" ? "book" : "poster"}
                      className={`aspect-[2/3] shadow-[0_10px_30px_-8px_rgba(0,0,0,0.5)] ${key === "books" ? "rounded-[3px]" : "rounded-lg"}`}
                    />
                  </div>
                ))}
              </div>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
