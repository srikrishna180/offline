import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useFetcher, useNavigate } from "react-router";
import type { Route } from "./+types/today";
import { allCards, rank } from "~/lib/cards.server";
import { CATEGORIES } from "~/lib/categories";
import { deal, isPlace, itemPath, length, type Card } from "~/lib/cards";
import { askPosition, away, isOld, keep, saw, useMine, usePosition } from "~/lib/mine";
import { Icon } from "~/components/Icon";
import { Pic } from "~/components/Pic";
import { TileGrid } from "~/components/Tile";

export const meta = () => [{ title: "Someday" }];

/** The most interesting cards of each list. The browser picks about ten for this moment. */
export async function loader() {
  const ranked = rank(await allCards());
  const count: Record<string, number> = {};
  return { pool: ranked.filter((c) => (count[c.category] = (count[c.category] ?? 0) + 1) <= 45) };
}
/** The pile stays the same until you ask for more. */
export const shouldRevalidate = () => false;

type Pile = { cards: Card[]; at: number; kept: number[]; time: number };
type Way = "keep" | "skip" | "next";
const STORE = "someday.pile";
const FRESH = 3 * 3600_000;

export default function Today({ loaderData }: Route.ComponentProps) {
  const [pile, setPile] = useState<Pile | null>(null);

  const start = useCallback((pool: Card[], again: boolean) => {
    // The same pile when you come back from an item.
    if (!again) {
      try {
        const old = JSON.parse(sessionStorage.getItem(STORE) ?? "null") as Pile | null;
        if (old && Date.now() - old.time < FRESH && old.cards.length) return setPile(old);
      } catch {}
    }
    setPile({ cards: deal(pool, isOld), at: 0, kept: [], time: Date.now() });
  }, []);
  useEffect(() => { start(loaderData.pool, false); }, []);
  useEffect(() => { if (pile) try { sessionStorage.setItem(STORE, JSON.stringify(pile)); } catch {} }, [pile]);

  const decide = useCallback((way: Way) => {
    setPile((p) => {
      const card = p?.cards[p.at];
      if (!p || !card) return p;
      saw(card.id);
      if (way === "keep") keep(card.id);
      return { ...p, at: p.at + 1, kept: way === "keep" ? [...p.kept, card.id] : p.kept };
    });
  }, []);

  if (!pile) return <main className="stage grid place-items-center"><h1 className="sr-only">Today</h1><p role="status" className="text-soft">Finding something good</p></main>;
  const left = pile.cards.slice(pile.at);
  if (!left.length) return <End pile={pile} again={() => start(loaderData.pool, true)} />;

  return (
    <main className="stage">
      <h1 className="sr-only">Today</h1>
      {left.slice(0, 2).map((c, i) => c.picture && (
        <div key={c.id} className="ambient max-lg:hidden" data-on={i === 0} aria-hidden><img src={c.picture.small} alt="" /></div>
      ))}
      <div className="pointer-events-none absolute inset-x-0 top-[calc(max(0.9rem,env(safe-area-inset-top))+1.1rem)] z-20 flex gap-1 px-5 lg:inset-x-auto lg:top-auto lg:bottom-8 lg:left-1/2 lg:-translate-x-1/2 lg:px-0" role="img" aria-label={`Card ${pile.at + 1} of ${pile.cards.length}`}>
        {pile.cards.map((c, i) => <span key={c.id} className={`h-1.5 rounded-full bg-white transition-all duration-500 ${i === pile.at ? "w-4 opacity-80" : i < pile.at ? "w-1.5 opacity-95" : "w-1.5 opacity-30"}`} />)}
      </div>
      <div className="cards">
        {left.slice(0, 2).reverse().map((card) => <DeckCard key={card.id} card={card} top={card === left[0]} hint={pile.at === 0} onDone={decide} />)}
      </div>
      <p className="sr-only" aria-live="polite">{left[0].title}. Card {pile.at + 1} of {pile.cards.length}.</p>
    </main>
  );
}

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function DeckCard({ card, top, hint, onDone }: { card: Card; top: boolean; hint: boolean; onDone: (w: Way) => void }) {
  const box = useRef<HTMLElement>(null), stamp = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; dx: number; dy: number; vx: number; vy: number; t: number; id: number } | null>(null);
  const moved = useRef(false), leaving = useRef(false);
  const here = usePosition(), navigate = useNavigate();
  const place = isPlace(card), near = away(here, card.place);

  const put = (dx: number, dy: number) => {
    const el = box.current!, up = Math.min(0, dy);
    el.style.transform = `translate(${dx}px, ${up + Math.max(0, dy) * 0.2}px) rotate(${dx / 28}deg)`;
    const s = stamp.current!, side = Math.abs(dx) > 40 && Math.abs(dx) > -dy;
    s.style.opacity = side ? String(Math.min(1, (Math.abs(dx) - 40) / 60)) : "0";
    s.dataset.way = dx > 0 ? "keep" : "skip";
    s.textContent = dx > 0 ? "I want this" : "Not now";
  };

  const leave = useCallback((way: Way) => {
    const el = box.current;
    if (!el || leaving.current) return;
    leaving.current = true;
    const w = innerWidth, end = way === "keep" ? `translate(${w * 1.2}px, 40px) rotate(16deg)` : way === "skip" ? `translate(${-w * 1.2}px, 40px) rotate(-16deg)` : `translate(0, ${-innerHeight * 1.15}px)`;
    const go = calm()
      ? el.animate({ opacity: [1, 0] }, { duration: 200, fill: "forwards" })
      : el.animate({ transform: [el.style.transform || "none", end] }, { duration: 420, easing: "cubic-bezier(0.3, 0.1, 0.4, 1)", fill: "forwards" });
    navigator.vibrate?.(way === "keep" ? 18 : 8);
    go.finished.then(() => onDone(way), () => {});
  }, [onDone]);

  // The next card waits a little smaller, then grows into place.
  useLayoutEffect(() => {
    const el = box.current!;
    if (calm()) return;
    if (top) { el.style.transition = "transform 0.6s var(--settle)"; el.style.transform = "none"; }
    else { el.style.transition = "none"; el.style.transform = "scale(0.94)"; }
  }, [top]);

  useEffect(() => {
    if (!top) return;
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return;
      const way = ({ ArrowRight: "keep", ArrowLeft: "skip", ArrowUp: "next", ArrowDown: "next" } as Record<string, Way>)[e.key];
      if (way) { e.preventDefault(); leave(way); }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [top, leave]);

  const release = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    // Where the card would land if you let it fly.
    const x = d.dx + d.vx * 180, y = d.dy + d.vy * 180;
    if (e.type === "pointerup" && Math.abs(x) > Math.abs(y) && Math.abs(x) > 150) return leave(x > 0 ? "keep" : "skip");
    if (e.type === "pointerup" && y < -170) return leave("next");
    box.current!.style.transition = "transform 0.6s var(--settle)";
    box.current!.style.transform = "none";
    stamp.current!.style.opacity = "0";
  };

  return (
    <article ref={box} className={place ? "card" : "card cover"} inert={!top}
      onPointerDown={(e) => {
        moved.current = false;
        if (!top || leaving.current || e.button || (e.target as Element).closest("button")) return;
        drag.current = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, vx: 0, vy: 0, t: e.timeStamp, id: e.pointerId };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y, dt = Math.max(1, e.timeStamp - d.t);
        if (!moved.current && Math.hypot(dx, dy) < 8) return;
        if (!moved.current) { moved.current = true; box.current!.style.transition = "none"; box.current!.setPointerCapture(e.pointerId); }
        Object.assign(d, { vx: 0.6 * d.vx + (0.4 * (dx - d.dx)) / dt, vy: 0.6 * d.vy + (0.4 * (dy - d.dy)) / dt, dx, dy, t: e.timeStamp });
        put(dx, dy);
      }}
      onPointerUp={release} onPointerCancel={release}
      onClickCapture={(e) => { if (moved.current) { e.preventDefault(); e.stopPropagation(); moved.current = false; } }}>
      <Pic card={card} eager className="backdrop" />
      {place ? <Pic card={card} large eager className="art" /> : <div className="room"><Pic card={card} large eager className="art whole" /></div>}
      <div className="shade" />
      <div ref={stamp} className="stamp bg-black/60 text-white data-[way=keep]:bg-white data-[way=keep]:text-black" aria-hidden />
      <div className="words">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.9375rem] font-semibold">
          <Icon name={card.category} />{card.kind ?? CATEGORIES[card.category].label}
          {near ? <span>· {near}</span> : card.place && here !== "no" ? (
            <button type="button" onClick={askPosition} className="chip inline-flex min-h-8 items-center gap-1.5 rounded-full bg-black/55 px-3"><Icon name="near" className="size-4" />How far?</button>
          ) : card.minutes ? <span>· {length(card.minutes)}</span> : null}
        </p>
        <h2 className={card.question ? "font-serif text-[1.75rem] leading-[1.2] font-bold" : "line-clamp-3 text-hero font-bold text-balance"}>
          <Link to={itemPath(card)} viewTransition draggable={false} className="open" onClick={(e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); navigate(itemPath(card), { viewTransition: true }); } }}>
            {card.question ?? card.title}
          </Link>
        </h2>
        <p className={card.question ? "font-semibold" : "line-clamp-3 text-xl leading-snug"}>{card.question ? card.title : card.hook}</p>
        <div className="pair mt-2">
          <button type="button" className="btn btn-glass" onClick={() => leave("skip")}><Icon name="x" />Not now</button>
          <button type="button" className="btn btn-white" onClick={() => leave("keep")}><Icon name="bookmarkFill" />I want this</button>
        </div>
        <button type="button" onClick={() => leave("next")} className="next mx-auto inline-flex min-h-8 items-center gap-1.5 px-3 text-[0.8125rem] opacity-85 lg:mx-0 lg:px-0">
          <Icon name="up" className="size-4" /><span className="lg:hidden">{hint ? "Swipe up for the next one" : "Next"}</span><span className="hidden lg:inline">Next, or use the arrow keys</span>
        </button>
      </div>
    </article>
  );
}

/** The end is part of it: go and do one. */
function End({ pile, again }: { pile: Pile; again: () => void }) {
  const mine = useMine(), more = useFetcher<{ cards: Card[] }>();
  const today = pile.cards.filter((c) => pile.kept.includes(c.id));
  const older = today.length === 0 && mine.kept.length > 0;
  useEffect(() => { if (older) more.load(`/cards?ids=${mine.kept.slice(0, 4)}`); }, [older]);
  const cards = today.length ? today : (more.data?.cards ?? []);
  return (
    <main className="edge min-h-dvh bg-ground pt-24 pb-36 md:pt-32">
      <h1 className="text-hero font-bold">That's today.</h1>
      <p className="mt-2 text-xl text-soft">{today.length ? `You kept ${today.length}. Pick one.` : cards.length ? "You still have these. Pick one." : "Nothing caught your eye. That is fine, it changes every time."}</p>
      <div className="my-8"><TileGrid cards={cards} /></div>
      <button type="button" className="btn" onClick={again}>Show me ten more</button>
    </main>
  );
}
