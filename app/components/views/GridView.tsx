import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { Item } from "~/db/schema";
import { CATEGORIES, type Category } from "~/lib/categories";
import { Cover } from "~/components/Cover";
import { AddButton, SearchField, stagger, useSearch } from "./shared";

const regionOf = (i: Item) => i.genre || "Other";
/** Brisbane items carry a "Type: Bakeries and desserts" note line. */
const typeOf = (i: Item) => i.notes?.match(/^Type: (.+)$/m)?.[1] ?? "More";

function Tile({ item, category, index, row }: { item: Item; category: Category; index: number; row?: boolean }) {
  return (
    <Link
      to={`/${category}/${item.id}`}
      preventScrollReset
      style={stagger(index, 40)}
      className={`group relative block aspect-[4/5] animate-rise overflow-hidden rounded-3xl shadow-sm ring-1 ring-black/5 transition duration-500 ease-[var(--ease-apple)] hover:-translate-y-1 hover:shadow-2xl ${
        row ? "w-52 shrink-0 snap-start sm:w-60" : ""
      }`}
    >
      <Cover src={item.imageUrl} title="" variant="tile" className="absolute inset-0 h-full w-full transition duration-700 group-hover:scale-105" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-5">
        {item.status !== "todo" && (
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-70">{CATEGORIES[category].statusLabels[item.status as "todo"]}</p>
        )}
        <p className="mt-1 line-clamp-2 font-display text-lg font-bold leading-tight sm:text-xl">{item.title}</p>
        {item.subtitle && <p className="mt-0.5 line-clamp-1 text-sm opacity-75">{item.subtitle}</p>}
      </div>
    </Link>
  );
}

function Heading({ title, count }: { title: string; count: number }) {
  return (
    <h2 className="font-display text-xl font-bold tracking-tight">
      {title} <span className="ml-1 text-base font-medium text-neutral-400">{count}</span>
    </h2>
  );
}

function Row({ title, items, category, onMore }: { title: string; items: Item[]; category: Category; onMore?: () => void }) {
  if (!items.length) return null;
  return (
    <section className="mt-10">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <Heading title={title} count={items.length} />
        {onMore && items.length > 4 && (
          <button onClick={onMore} className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400">
            See all
          </button>
        )}
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-4 sm:-mx-8 sm:px-8">
        {items.map((item, i) => (
          <Tile key={item.id} item={item} category={category} index={Math.min(i, 8)} row />
        ))}
      </div>
    </section>
  );
}

function Grid({ title, items, category }: { title: string; items: Item[]; category: Category }) {
  if (!items.length) return null;
  return (
    <section className="mt-10">
      <div className="mb-4">
        <Heading title={title} count={items.length} />
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5">
        {items.map((item, i) => (
          <Tile key={item.id} item={item} category={category} index={Math.min(i, 12)} />
        ))}
      </div>
    </section>
  );
}

export function GridView({ category, items }: { category: Category; items: Item[] }) {
  const c = CATEGORIES[category];
  const { q, setQ, filtered } = useSearch(items);
  const [region, setRegion] = useState<string | null>(null);

  // Brisbane first, then by size; "Elsewhere"/"Other" last.
  const regions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const i of items) counts.set(regionOf(i), (counts.get(regionOf(i)) ?? 0) + 1);
    const rank = (r: string) => (r === "Brisbane" ? 0 : r === "Elsewhere" || r === "Other" ? 2 : 1);
    return [...counts].sort((a, b) => rank(a[0]) - rank(b[0]) || b[1] - a[1]);
  }, [items]);

  const pick = (r: string | null) => {
    setRegion(r);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const inRegion = region ? filtered.filter((i) => regionOf(i) === region) : filtered;
  const open = inRegion.filter((i) => i.status === "todo");
  const doing = inRegion.filter((i) => i.status === "doing");
  const done = inRegion.filter((i) => i.status === "done");

  let body: React.ReactNode;
  if (q) {
    body = <Grid title="Results" items={filtered} category={category} />;
  } else if (region) {
    // One region: Brisbane splits into its types (cafes, bakeries…); others are one grid.
    const types = [...new Set(open.map(typeOf))];
    body = (
      <>
        <Row title={c.statusLabels.doing} items={doing} category={category} />
        {region === "Brisbane" && types.length > 1 ? (
          types.map((t) => <Grid key={t} title={t} items={open.filter((i) => typeOf(i) === t)} category={category} />)
        ) : (
          <Grid title={c.statusLabels.todo} items={open} category={category} />
        )}
        <Grid title={c.statusLabels.done} items={done} category={category} />
      </>
    );
  } else {
    body = (
      <>
        <Row title={c.statusLabels.doing} items={doing} category={category} />
        {regions.map(([r]) => (
          <Row key={r} title={r} items={open.filter((i) => regionOf(i) === r)} category={category} onMore={() => pick(r)} />
        ))}
        <Row title={c.statusLabels.done} items={done} category={category} />
      </>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 pb-28 pt-10 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="animate-rise">
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{c.label}</h1>
          <p className="mt-1 text-neutral-500">
            {items.length} saved{regions.length > 1 && ` · ${regions.length} regions`}
          </p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <SearchField value={q} onChange={setQ} />
          <AddButton category={category} />
        </div>
      </div>

      {items.length === 0 ? (
        <div className="mt-20 flex animate-rise flex-col items-center text-center">
          <span className="text-6xl">{c.emoji}</span>
          <p className="mt-4 font-display text-xl font-semibold">Nothing here yet</p>
          <p className="mt-1 text-neutral-500">Add your first one to get started.</p>
        </div>
      ) : (
        <>
          {!q && regions.length > 1 && (
            <nav className="no-scrollbar sticky top-14 z-10 -mx-4 mt-6 flex gap-2 overflow-x-auto bg-[#f5f5f7]/80 px-4 py-3 backdrop-blur-xl sm:-mx-8 sm:px-8 dark:bg-[#0b0b0c]/80">
              {[["All", items.length] as const, ...regions].map(([r, n]) => {
                const active = (r === "All" ? null : r) === region;
                return (
                  <button
                    key={r}
                    onClick={() => pick(r === "All" ? null : r)}
                    className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition duration-300 ${
                      active
                        ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                        : "bg-white text-neutral-700 ring-1 ring-black/5 hover:bg-neutral-100 dark:bg-white/10 dark:text-neutral-200 dark:ring-white/10"
                    }`}
                  >
                    {r} <span className="opacity-50">{n}</span>
                  </button>
                );
              })}
            </nav>
          )}
          {body}
        </>
      )}
    </main>
  );
}
