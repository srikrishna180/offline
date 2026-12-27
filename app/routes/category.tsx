import { data, Link, useSearchParams, type ShouldRevalidateFunctionArgs } from "react-router";
import type { Route } from "./+types/category";
import { allCards } from "~/lib/cards.server";
import { CATEGORIES, isCategory } from "~/lib/categories";
import { listsOf, type Card } from "~/lib/cards";
import { askPosition, kilometres, usePosition } from "~/lib/mine";
import { Icon } from "~/components/Icon";
import { TileGrid } from "~/components/Tile";

export function meta({ loaderData: d }: Route.MetaArgs) {
  return [{ title: d ? `${CATEGORIES[d.category].label} · Someday` : "Not found" }];
}

export async function loader({ params }: Route.LoaderArgs) {
  if (!isCategory(params.category)) throw data("Not found", { status: 404 });
  return { category: params.category, cards: await allCards(params.category) };
}
/** Choosing a list or an order only sorts what is already here. */
export const shouldRevalidate = ({ currentUrl, nextUrl, formMethod, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs) =>
  !formMethod && currentUrl.pathname === nextUrl.pathname && currentUrl.search !== nextUrl.search ? false : defaultShouldRevalidate;

export default function CategoryPage({ loaderData }: Route.ComponentProps) {
  const { category, cards } = loaderData, c = CATEGORIES[category];
  const [params, setParams] = useSearchParams(), here = usePosition();
  const name = params.get("list"), order = params.get("order") ?? "new", places = category === "travel" || category === "food";
  const lists = listsOf(category, cards);
  const shown = name ? cards.filter((x) => x.groups.includes(name)) : cards;
  const done = shown.filter((x) => x.done).length;
  const by: Record<string, (a: Card, b: Card) => number> = {
    // Sharp pictures first among things saved on the same day.
    new: (a, b) => Math.floor(b.createdAt / 86400_000) - Math.floor(a.createdAt / 86400_000) || Number(!!b.picture?.sharp) - Number(!!a.picture?.sharp) || a.id - b.id,
    name: (a, b) => a.title.localeCompare(b.title),
    near: (a, b) => (kilometres(here, a.place) ?? 1e9) - (kilometres(here, b.place) ?? 1e9),
  };
  const sorted = [...shown].sort((a, b) => Number(a.done) - Number(b.done) || (by[order] ?? by.new)(a, b));

  const chip = (label: string, value: string | null) => {
    const next = new URLSearchParams(params);
    value ? next.set("list", value) : next.delete("list");
    const on = value === name;
    return (
      <Link key={label} to={`?${next}`} replace preventScrollReset aria-current={on ? "true" : undefined}
        className={`btn min-h-11! rounded-full! py-2! text-[0.9375rem] whitespace-nowrap ${on ? "bg-ink! text-ground!" : ""}`}>{label}</Link>
    );
  };

  return (
    <main className="pt-20 pb-36 md:pt-28">
      <div className="edge flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <Link to="/browse" viewTransition className="-ml-1.5 inline-flex min-h-11 items-center gap-0.5 rounded-lg pr-2 text-brand-text"><Icon name="back" className="size-5" />Browse</Link>
          <h1 className="text-hero font-bold">{name ?? c.label}</h1>
          <p className="mt-1 text-soft">{done ? `${done} of ${shown.length} done` : `${shown.length} saved`}</p>
        </div>
        <label className="flex items-center gap-2 text-[0.9375rem] text-soft">
          Order
          <select value={order} className="field min-h-11! w-auto! py-2!"
            onChange={(e) => { if (e.target.value === "near") askPosition(); const p = new URLSearchParams(params); p.set("order", e.target.value); setParams(p, { replace: true, preventScrollReset: true }); }}>
            <option value="new">Newest first</option>
            <option value="name">By name</option>
            {places && <option value="near">Nearest first</option>}
          </select>
        </label>
      </div>
      {order === "near" && here === "no" && <p role="status" className="edge mt-3 text-soft">Your browser does not share your position, so the order is not by distance. You can allow it in the browser's site settings.</p>}
      {done > 0 && (
        <div className="edge mt-4" aria-hidden>
          <div className="h-1.5 overflow-hidden rounded-full bg-panel"><div className="h-full min-w-1.5 rounded-full" style={{ width: `${(100 * done) / shown.length}%`, background: `var(--${category})` }} /></div>
        </div>
      )}
      {lists.length > 1 && <nav aria-label="Lists" className="shelf mt-5">{chip("Everything", null)}{lists.map((l) => chip(l.name, l.name))}</nav>}
      <div className="edge mt-7">{sorted.length ? <TileGrid cards={sorted} /> : <p className="text-xl text-soft">Nothing here yet. <Link to={`/${category}/new`} className="text-brand-text underline">Add the first one</Link>.</p>}</div>
    </main>
  );
}
