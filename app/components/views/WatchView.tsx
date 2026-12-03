import { Link, useFetcher } from "react-router";
import type { Item } from "~/db/schema";
import { CATEGORIES } from "~/lib/categories";
import { Cover } from "~/components/Cover";
import { AddButton, SearchField, stagger, useSearch } from "./shared";

const labels = CATEGORIES.watch.statusLabels;

function Hero({ item }: { item: Item }) {
  const fetcher = useFetcher();
  const status = (fetcher.formData?.get("status") as string) ?? item.status;
  const meta = [item.kind === "series" ? "Series" : "Movie", item.year, item.genre].filter(Boolean);

  return (
    <section className="relative isolate overflow-hidden">
      {item.imageUrl && (
        <img
          src={item.imageUrl}
          alt=""
          aria-hidden
          className="absolute inset-0 -z-10 h-full w-full scale-110 animate-fade-in object-cover object-top opacity-60 blur-2xl saturate-150"
        />
      )}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black via-black/70 to-black/10" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-black to-transparent" />

      <div className="mx-auto flex min-h-[62vh] max-w-7xl items-end gap-10 px-4 pb-14 pt-24 sm:px-8">
        <div className="max-w-xl animate-rise">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">
            {item.status === "doing" ? "Continue Watching" : "Up Next"}
          </p>
          <h1 className="mt-3 font-display text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl">
            {item.title.replace(/\s*\(\d{4}\)$/, "")}
          </h1>
          <p className="mt-4 text-sm font-medium text-white/70">{meta.join(" · ")}</p>
          {item.description && <p className="mt-3 line-clamp-3 text-[15px] leading-relaxed text-white/80">{item.description}</p>}
          <div className="mt-7 flex flex-wrap gap-3">
            <button
              onClick={() =>
                fetcher.submit(
                  { intent: "status", status: status === "done" ? "todo" : "done" },
                  { method: "post", action: `/watch/${item.id}` },
                )
              }
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-black transition hover:bg-white/90 active:scale-[0.97]"
            >
              {status === "done" ? "✓ Watched" : "Mark as Watched"}
            </button>
            <Link
              to={`/watch/${item.id}`}
              preventScrollReset
              className="rounded-full bg-white/15 px-6 py-3 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/25 active:scale-[0.97]"
            >
              Details
            </Link>
          </div>
        </div>
        <Link to={`/watch/${item.id}`} preventScrollReset className="ml-auto hidden shrink-0 md:block">
          <Cover
            src={item.imageUrl}
            title={item.title}
            variant="poster"
            eager
            className="aspect-[2/3] w-64 animate-scale-in rounded-2xl shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] ring-1 ring-white/10 transition duration-500 hover:scale-[1.02] lg:w-72"
          />
        </Link>
      </div>
    </section>
  );
}

function Poster({ item, index, grid = false }: { item: Item; index: number; grid?: boolean }) {
  return (
    <Link
      to={`/watch/${item.id}`}
      preventScrollReset
      style={stagger(index, grid ? 15 : 40)}
      className={`group animate-rise outline-none ${grid ? "" : "w-[140px] shrink-0 snap-start sm:w-[180px]"}`}
    >
      <div className="relative">
        <Cover
          src={item.imageUrl}
          title={item.title}
          variant="poster"
          className="aspect-[2/3] rounded-xl shadow-lg ring-1 ring-white/10 transition duration-500 ease-[var(--ease-apple)] group-hover:scale-[1.04] group-hover:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.9)] group-hover:ring-white/40 group-focus-visible:ring-2 group-focus-visible:ring-white"
        />
        {item.status === "done" && (
          <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-black/60 text-xs text-white backdrop-blur-md">✓</span>
        )}
      </div>
      <p className="mt-2.5 truncate text-[13px] font-medium text-white/90">{item.title}</p>
      <p className="text-[12px] text-white/45">{[item.year, item.kind === "series" ? "Series" : "Movie"].filter(Boolean).join(" · ")}</p>
    </Link>
  );
}

function Row({ title, items }: { title: string; items: Item[] }) {
  if (!items.length) return null;
  return (
    <section className="mt-10">
      <h2 className="mb-4 flex items-center gap-1 px-4 font-display text-xl font-bold tracking-tight sm:px-8">
        {title}
        <span className="text-white/40">›</span>
      </h2>
      <div className="no-scrollbar flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-6 pt-1 sm:scroll-px-8 sm:gap-5 sm:px-8">
        {items.map((item, i) => (
          <Poster key={item.id} item={item} index={i} />
        ))}
      </div>
    </section>
  );
}

/** Collections come from "From: <list name>" lines in notes. */
function collections(items: Item[]) {
  const map = new Map<string, Item[]>();
  for (const item of items) {
    for (const m of item.notes?.matchAll(/^From: (.+)$/gm) ?? []) {
      const name = m[1].trim();
      if (!map.has(name)) map.set(name, []);
      map.get(name)!.push(item);
    }
  }
  return [...map.entries()];
}

function AllGrid({ items }: { items: Item[] }) {
  if (!items.length) return null;
  return (
    <section className="mt-10 px-4 sm:px-8">
      <h2 className="mb-5 font-display text-xl font-bold tracking-tight">
        All <span className="text-white/40">{items.length}</span>
      </h2>
      <div className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 sm:gap-x-5 md:grid-cols-6 lg:grid-cols-7">
        {items.map((item, i) => (
          <Poster key={item.id} item={item} index={i} grid />
        ))}
      </div>
    </section>
  );
}

export function WatchView({ items }: { items: Item[] }) {
  const { q, setQ, filtered } = useSearch(items);
  const featured =
    items.find((i) => i.status === "doing" && i.imageUrl) ??
    items.find((i) => i.status === "todo" && i.imageUrl && i.description) ??
    items.find((i) => i.imageUrl) ??
    items[0];

  return (
    <main className="dark min-h-screen bg-black pb-24 text-white">
      {featured && !q && <Hero item={featured} />}
      <div className={`mx-auto max-w-7xl ${featured && !q ? "" : "pt-10"}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-6 sm:px-8">
          <h2 className="font-display text-2xl font-bold tracking-tight">{q ? "Search" : "Your Watchlist"}</h2>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <SearchField value={q} onChange={setQ} dark />
            <AddButton category="watch" dark />
          </div>
        </div>
        {q ? (
          <AllGrid items={filtered} />
        ) : (
          <>
            <Row title={labels.doing} items={filtered.filter((i) => i.status === "doing")} />
            <Row title="My Picks" items={filtered.filter((i) => i.status === "todo" && !i.notes?.includes("From: "))} />
            {collections(filtered.filter((i) => i.status !== "done")).map(([name, list]) => (
              <Row key={name} title={name} items={list} />
            ))}
            <Row title="Series" items={filtered.filter((i) => i.kind === "series")} />
            <Row title={labels.done} items={filtered.filter((i) => i.status === "done")} />
            <AllGrid items={filtered} />
          </>
        )}
        {filtered.length === 0 && <p className="mt-16 text-center text-white/50">Nothing here yet.</p>}
      </div>
    </main>
  );
}
