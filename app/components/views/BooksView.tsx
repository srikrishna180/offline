import { Link } from "react-router";
import type { Item } from "~/db/schema";
import { CATEGORIES } from "~/lib/categories";
import { Cover } from "~/components/Cover";
import { AddButton, SearchField, stagger, useSearch } from "./shared";

const labels = CATEGORIES.books.statusLabels;

function BookTile({ item, index }: { item: Item; index: number }) {
  return (
    <Link
      to={`/books/${item.id}`}
      preventScrollReset
      style={stagger(index)}
      className="group flex animate-rise flex-col outline-none"
    >
      <div className="flex aspect-[2/3] items-end">
        <Cover
          src={item.imageUrl}
          title={item.title}
          subtitle={item.subtitle}
          className="aspect-[2/3] w-full rounded-[3px] shadow-[0_1px_2px_rgba(0,0,0,0.12),0_10px_24px_-10px_rgba(0,0,0,0.45)] transition duration-500 ease-[var(--ease-apple)] group-hover:-translate-y-1.5 group-hover:shadow-[0_2px_4px_rgba(0,0,0,0.12),0_22px_40px_-12px_rgba(0,0,0,0.5)] group-focus-visible:ring-2 group-focus-visible:ring-blue-500"
        />
      </div>
      <div className="mt-3 min-w-0">
        <p className="line-clamp-2 text-[13px] font-medium leading-snug">{item.title.split(":")[0]}</p>
        {item.subtitle && <p className="mt-0.5 truncate text-[12px] text-neutral-500">{item.subtitle}</p>}
        {item.status === "done" && <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Finished</p>}
      </div>
    </Link>
  );
}

function ReadingNowCard({ item, index }: { item: Item; index: number }) {
  return (
    <Link
      to={`/books/${item.id}`}
      preventScrollReset
      style={stagger(index, 60)}
      className="group relative flex w-[300px] shrink-0 animate-rise snap-start items-end gap-4 overflow-hidden rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 transition duration-500 ease-[var(--ease-apple)] hover:shadow-xl sm:w-[360px] dark:bg-white/[0.06] dark:ring-white/10"
    >
      {item.imageUrl && (
        <img src={item.imageUrl} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-150 object-cover opacity-20 blur-2xl" />
      )}
      <Cover
        src={item.imageUrl}
        title={item.title}
        className="relative aspect-[2/3] w-24 shrink-0 rounded-[3px] shadow-lg transition duration-500 group-hover:-translate-y-1"
      />
      <div className="relative min-w-0 pb-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">Reading Now</p>
        <p className="mt-1 line-clamp-2 font-serif text-lg font-semibold leading-tight">{item.title.split(":")[0]}</p>
        {item.subtitle && <p className="mt-0.5 truncate text-sm text-neutral-500">{item.subtitle}</p>}
      </div>
    </Link>
  );
}

function Shelf({ title, items }: { title: string; items: Item[] }) {
  if (!items.length) return null;
  return (
    <section className="mt-12">
      <div className="mb-5 flex items-baseline justify-between border-b border-black/10 pb-2 dark:border-white/10">
        <h2 className="font-display text-xl font-bold tracking-tight">{title}</h2>
        <span className="text-sm text-neutral-500">{items.length}</span>
      </div>
      <div className="grid grid-cols-3 gap-x-4 gap-y-9 sm:grid-cols-4 sm:gap-x-7 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
        {items.map((item, i) => (
          <BookTile key={item.id} item={item} index={i} />
        ))}
      </div>
    </section>
  );
}

export function BooksView({ items }: { items: Item[] }) {
  const { q, setQ, filtered } = useSearch(items);
  const reading = filtered.filter((i) => i.status === "doing");

  return (
    <main className="min-h-screen bg-[#faf8f5] dark:bg-[#111]">
      <div className="mx-auto max-w-7xl px-4 pb-28 pt-10 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="animate-rise">
            <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">Books</h1>
            <p className="mt-1 text-neutral-500">{items.length} in your library</p>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <SearchField value={q} onChange={setQ} />
            <AddButton category="books" />
          </div>
        </div>

        {reading.length > 0 && (
          <section className="mt-10">
            <div className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-4 sm:-mx-8 sm:px-8">
              {reading.map((item, i) => (
                <ReadingNowCard key={item.id} item={item} index={i} />
              ))}
            </div>
          </section>
        )}

        {q ? (
          <Shelf title={`Results for “${q}”`} items={filtered} />
        ) : (
          <>
            <Shelf title={labels.todo} items={filtered.filter((i) => i.status === "todo")} />
            <Shelf title={labels.done} items={filtered.filter((i) => i.status === "done")} />
          </>
        )}
        {filtered.length === 0 && <p className="mt-16 text-center text-neutral-500">No books found.</p>}
      </div>
    </main>
  );
}
