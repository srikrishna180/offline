import { data, Link, useSearchParams, type ShouldRevalidateFunctionArgs } from "react-router";
import type { Route } from "./+types/category";
import { allCards } from "~/lib/cards.server";
import { CATEGORIES, isCategory } from "~/lib/categories";
import { best, countryOf, isPlace, listsOf, NOWHERE, spotPath, stateOf, type Card, type List, type Spot } from "~/lib/cards";
import { askPosition, kilometres, usePosition } from "~/lib/mine";
import { Icon } from "~/components/Icon";
import { Tile, TileGrid } from "~/components/Tile";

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

/** One category, by kind or by place: country, then state, then kind. */
export default function CategoryPage({ loaderData }: Route.ComponentProps) {
  const { category } = loaderData, label = CATEGORIES[category].label, places = isPlace({ category });
  const [params] = useSearchParams(), get = (k: string) => params.get(k) ?? undefined;
  const country = places ? get("country") : undefined, state = country ? get("state") : undefined, list = get("list");
  const byPlace = places && (!!country || get("by") === "place"), here: Spot = { category, byPlace, country, state };

  const inside = loaderData.cards.filter((c) => (!country || countryOf(c) === country) && (!state || stateOf(c) === state));
  const states = country && !state ? listsOf(inside, stateOf, (s) => ({ ...here, state: s })) : [];
  const byState = states.length > 1;
  const lists = byPlace && !country ? listsOf(inside, countryOf, (c) => ({ category, country: c }))
    : byState ? states : listsOf(inside, (c) => c.group, (l) => ({ ...here, list: l }));
  const one = list ? inside.filter((c) => c.group === list) : country && !byState && (inside.length <= 12 || lists.length === 1) ? inside : null;

  // One step back: kind → state → country → all places.
  const single = country && new Set(loaderData.cards.filter((c) => countryOf(c) === country).map(stateOf)).size < 2;
  const back: [string, string] = list ? (state ? [state, spotPath({ category, country, state })] : country ? [country, spotPath({ category, country })] : [label, `/${category}`])
    : state && !single ? [country!, spotPath({ category, country })] : country ? [`${label} by place`, spotPath({ category, byPlace: true })] : ["Browse", "/browse"];
  const title = list ?? state ?? country ?? label;

  return (
    <main className="pt-20 pb-36 md:pt-28">
      <div className="edge">
        <Link to={back[1]} className="-ml-1.5 inline-flex min-h-11 items-center gap-0.5 rounded-lg pr-2 text-brand-text"><Icon name="back" className="size-5" />{back[0]}</Link>
        <h1 className="text-hero font-bold">{title}</h1>
        {list && country && <p className="text-soft">in {state ?? country}</p>}
      </div>
      {!loaderData.cards.length ? (
        <p className="edge mt-4 text-xl text-soft">Nothing here yet. <Link to={`/${category}/new`} className="text-brand-text underline">Add the first one</Link>.</p>
      ) : !inside.length || (one && !one.length) ? <p className="edge mt-4 text-xl text-soft">Nothing in this group now.</p>
      : one ? <Group key={title} cards={one} done={one.filter((c) => c.done).length} category={category} /> : (
        <>
          <p className="edge mt-1 text-soft">{inside.length} saved, in {lists.filter((l) => l.name !== NOWHERE).length} {byPlace && !country ? "countries" : byState ? "parts of the country" : "groups"}</p>
          {places && !country && (
            <nav aria-label="Group by" className="edge mt-4 flex">
              <span className="inline-flex rounded-full bg-panel p-1">
                {([[false, "By kind"], [true, "By place"]] as const).map(([k, text]) => (
                  <Link key={text} to={spotPath({ category, byPlace: k })} replace preventScrollReset aria-current={byPlace === k ? "true" : undefined}
                    className={`grid min-h-11 place-items-center rounded-full px-5 text-[0.9375rem] font-semibold transition-colors ${byPlace === k ? "bg-ink text-ground" : ""}`}>{text}</Link>
                ))}
              </span>
            </nav>
          )}
          <div className="mt-8 grid gap-10 *:min-w-0">
            {lists.map((l) => <Row key={l.name} list={l} states={byPlace && !country ? listsOf(l.cards, stateOf, (s) => ({ category, country: l.name, state: s })) : []} />)}
          </div>
        </>
      )}
    </main>
  );
}

function Row({ list: l, states }: { list: List; states: List[] }) {
  return (
    <section>
      <h2 className="edge mb-3 text-[1.375rem] font-bold">
        <Link to={l.to} className="flex min-h-11 items-center gap-1 rounded-lg">
          {l.name}<Icon name="right" className="size-5 shrink-0 text-soft" />
          <span className="ml-auto text-[1.0625rem] font-normal text-soft">{l.count}<span className="sr-only"> saved</span></span>
        </Link>
      </h2>
      {states.length > 1 && (
        <nav aria-label={`Parts of ${l.name}`} className="shelf mb-3 gap-2!">
          {states.map((s) => (
            <Link key={s.name} to={s.to} className="flex min-h-11 items-center gap-2 rounded-full bg-panel px-4 text-[0.9375rem] font-semibold">
              {s.name}<span className="font-normal text-soft">{s.count}<span className="sr-only"> saved</span></span>
            </Link>
          ))}
        </nav>
      )}
      <div className="shelf">
        {l.cards.slice(0, 12).map((c) => <Tile key={c.id} card={c} className="w-36 md:w-44" />)}
        {l.count > 12 && <Link to={l.to} className={`grid w-36 place-content-center justify-items-center gap-1 self-start rounded-tile bg-panel text-center font-semibold md:w-44 ${isPlace(l) ? "aspect-[4/5]" : "aspect-[2/3]"}`}>See all<span className="font-normal text-soft">{l.count}</span></Link>}
      </div>
    </section>
  );
}

function Group({ cards, done, category }: { cards: Card[]; done: number; category: string }) {
  const [params, setParams] = useSearchParams(), here = usePosition(), order = params.get("order") ?? "best";
  const by: Record<string, (a: Card, b: Card) => number> = {
    best,
    new: (a, b) => b.createdAt - a.createdAt || b.id - a.id,
    name: (a, b) => a.title.localeCompare(b.title),
    near: (a, b) => (kilometres(here, a.place) ?? 1e9) - (kilometres(here, b.place) ?? 1e9),
  };
  const sorted = [...cards].sort((a, b) => Number(a.done) - Number(b.done) || (by[order] ?? best)(a, b));
  return (
    <>
      <div className="edge mt-1 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="text-soft">{done ? `${done} of ${cards.length} done` : `${cards.length} saved`}</p>
        <label className="flex items-center gap-2 text-[0.9375rem] text-soft">
          Order
          <select value={order} className="field min-h-11! w-auto! py-2!"
            onChange={(e) => { if (e.target.value === "near") askPosition(); const p = new URLSearchParams(params); p.set("order", e.target.value); setParams(p, { replace: true, preventScrollReset: true }); }}>
            <option value="best">Best pictures first</option>
            <option value="new">Newest first</option>
            <option value="name">By name</option>
            {isPlace({ category }) && <option value="near">Nearest first</option>}
          </select>
        </label>
      </div>
      {order === "near" && here === "no" && <p role="status" className="edge mt-3 text-soft">Your browser does not share your position, so the order is not by distance. You can allow it in the browser's site settings.</p>}
      {done > 0 && (
        <div className="edge mt-4" aria-hidden>
          <div className="h-1.5 overflow-hidden rounded-full bg-panel"><div className="h-full min-w-1.5 rounded-full" style={{ width: `${(100 * done) / cards.length}%`, background: `var(--${category})` }} /></div>
        </div>
      )}
      <div className="edge mt-7"><TileGrid cards={sorted} /></div>
    </>
  );
}
