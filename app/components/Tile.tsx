import { Link, useViewTransitionState } from "react-router";
import { isPlace, itemPath, type Card, type List } from "~/lib/cards";
import { away, usePosition } from "~/lib/mine";
import { Icon } from "./Icon";
import { Pic } from "./Pic";

/** Picture first, the words under it. Opens into the item. */
export function Tile({ card, className = "", eager }: { card: Card; className?: string; eager?: boolean }) {
  const to = itemPath(card), moving = useViewTransitionState(to), here = usePosition();
  return (
    <Link to={to} viewTransition prefetch="intent" className={`tile block min-w-0 rounded-tile ${className}`}>
      <Pic card={card} eager={eager} className={isPlace(card) ? "aspect-[4/5] rounded-tile" : "aspect-[2/3] rounded-poster"} style={moving ? { viewTransitionName: "picture" } : undefined} />
      <span className="mt-2.5 line-clamp-2 text-[0.9375rem] leading-5 font-semibold">{card.title}</span>
      <span className="mt-0.5 flex items-center gap-1 text-[0.8125rem] leading-[1.125rem] text-soft">
        {card.done && <Icon name="check" className="size-3.5" />}
        <span className="truncate">{card.done ? "Did it" : (away(here, card.place) ?? card.line)}</span>
      </span>
    </Link>
  );
}

export const TileGrid = ({ cards }: { cards: Card[] }) => (
  <ul className="grid-tiles">
    {cards.map((c, i) => <li key={c.id}><Tile card={c} eager={i < 6} /></li>)}
  </ul>
);

export function ListTile({ list }: { list: List }) {
  return (
    <Link to={`/${list.category}?list=${encodeURIComponent(list.name)}`} prefetch="intent" className="tile block w-[13.75rem] rounded-panel md:w-[15rem]">
      {list.cover && <Pic card={list.cover} sizes="15rem" className="aspect-[4/5] rounded-panel" />}
      <span className="mt-3 line-clamp-2 leading-snug font-semibold">{list.name}</span>
      <span className="mt-0.5 block text-[0.9375rem] text-soft">{list.done ? `${list.done} of ${list.count} done` : `${list.count} saved`}</span>
    </Link>
  );
}
