import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { Item } from "~/db/schema";
import type { Category } from "~/lib/categories";

export function useSearch(items: Item[]) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return items;
    return items.filter((i) => [i.title, i.subtitle, i.genre, i.notes].some((v) => v?.toLowerCase().includes(s)));
  }, [items, q]);
  return { q, setQ, filtered };
}

export function SearchField({ value, onChange, dark }: { value: string; onChange: (v: string) => void; dark?: boolean }) {
  return (
    <label
      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm transition focus-within:ring-2 focus-within:ring-blue-500 sm:w-64 ${
        dark ? "bg-white/10 text-white" : "bg-black/[0.06] dark:bg-white/10"
      }`}
    >
      <svg viewBox="0 0 16 16" className="size-4 shrink-0 opacity-50" fill="none" stroke="currentColor" strokeWidth="1.6">
        <circle cx="7" cy="7" r="5" />
        <path d="M11 11l3.5 3.5" strokeLinecap="round" />
      </svg>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search"
        className="w-full bg-transparent placeholder:opacity-50 focus:outline-none"
      />
    </label>
  );
}

/** Staggered entrance delay, capped so long lists don't lag. */
export const stagger = (i: number, step = 25, max = 500) => ({ animationDelay: `${Math.min(i * step, max)}ms` });

export function AddButton({ category, dark }: { category: Category; dark?: boolean }) {
  return (
    <Link
      to={`/${category}/new`}
      preventScrollReset
      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold shadow-sm transition active:scale-[0.97] ${
        dark ? "bg-white text-black hover:bg-white/90" : "bg-neutral-900 text-white hover:bg-neutral-700 dark:bg-white dark:text-black"
      }`}
    >
      <svg viewBox="0 0 12 12" className="size-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M6 1v10M1 6h10" />
      </svg>
      Add
    </Link>
  );
}

