import { and, eq, isNull } from "drizzle-orm";
import { useEffect, useState } from "react";
import { data, Link, redirect, useFetcher, useNavigate } from "react-router";
import type { Route } from "./+types/item";
import { db, schema } from "~/db/client.server";
import { CATEGORIES, isCategory, type Category } from "~/lib/categories";
import { aboutOf, areaOf, extraOf, reasonOf, similarTo, sourceOf, toCard } from "~/lib/cards.server";
import { isPlace, length, spotPath, mapsURL, type Card } from "~/lib/cards";
import { away, keep, setTonight, unkeep, useMine, usePosition } from "~/lib/mine";
import { readItemForm, refreshArtwork, uniqueError } from "~/lib/items.server";
import { Icon } from "~/components/Icon";
import { ItemForm } from "~/components/ItemForm";
import { Menu } from "~/components/Menu";
import { Pic } from "~/components/Pic";
import { Sheet } from "~/components/Sheet";

async function getItem(category: string | undefined, id: string | undefined) {
  if (!isCategory(category)) throw data("Not found", { status: 404 });
  const item = await db
    .select()
    .from(schema.items)
    .where(and(eq(schema.items.id, Number(id)), eq(schema.items.category, category), isNull(schema.items.deletedAt)))
    .get();
  if (!item) throw data("Not found", { status: 404 });
  return item;
}

export function meta({ loaderData: data }: Route.MetaArgs) {
  return [{ title: data ? `${data.item.title} · Someday` : "Someday" }];
}

export async function loader({ params }: Route.LoaderArgs) {
  const item = await getItem(params.category, params.id), x = extraOf(item.id), card = toCard(item), lent = similarTo(item);
  return {
    item, card,
    reason: reasonOf(item), about: aboutOf(item), source: sourceOf(item), area: areaOf(item),
    answer: x.answer ?? null, credit: lent ? (extraOf(lent).credit ?? "") : card.picture?.sharp ? (x.credit ?? null) : null, standIn: !!lent || !!x.standIn,
  };
}

export async function action({ params, request }: Route.ActionArgs) {
  const item = await getItem(params.category, params.id);
  const form = await request.formData();
  const where = eq(schema.items.id, item.id);

  switch (form.get("intent")) {
    case "delete":
      // Soft delete: the row (and its image) stays so it can be restored and
      // so other devices learn about the delete when they sync.
      await db.update(schema.items).set({ deletedAt: Date.now() }).where(where).run();
      return redirect(`/${item.category}`);
    case "done": {
      // The same feelings as on the iPhone, saved as stars.
      const stars = { loved: 5, fine: 3, no: 1 }[String(form.get("feeling"))] ?? null;
      await db.update(schema.items).set({ status: "done", rating: stars }).where(where).run();
      return { ok: true };
    }
    case "undo":
      await db.update(schema.items).set({ status: "todo" }).where(where).run();
      return { ok: true };
    case "artwork":
      await refreshArtwork(item.id, true);
      return { ok: true };
    case "update": {
      const { title, values } = readItemForm(form, item.category);
      if (!title) return data({ error: "Title is required" }, { status: 400 });
      try {
        await db.update(schema.items).set(values).where(where).run();
      } catch (e) {
        return uniqueError(e, title);
      }
      // No image → look one up; pasted URL → save a local copy.
      await refreshArtwork(item.id);
      return { ok: true, saved: true };
    }
  }
  return data({ error: "Unknown action" }, { status: 400 });
}

export default function ItemPage({ loaderData, actionData }: Route.ComponentProps) {
  const { item, card, reason, about, source, area, answer, credit, standIn } = loaderData;
  const category = item.category as Category, c = CATEGORIES[category], place = isPlace(item);
  const navigate = useNavigate(), here = usePosition(), { kept } = useMine(), change = useFetcher();
  const [sheet, setSheet] = useState<"edit" | "done" | "read" | null>(null);
  const [turned, setTurned] = useState(false);
  useEffect(() => { if (actionData && "saved" in actionData) setSheet(null); }, [actionData]);
  useEffect(() => { setSheet(null); setTurned(false); }, [item.id]);

  const isKept = kept.includes(item.id);
  const facts = place ? [area ?? item.genre, away(here, card.place)] : [item.subtitle, card.kind, card.year, card.minutes && length(card.minutes)];
  const back = (e: React.MouseEvent) => { if ((history.state?.idx ?? 0) > 0) { e.preventDefault(); navigate(-1); } };

  const more = (
    <Menu label="More" button={<Icon name="more" />}>
        <button type="button" className="menu-row" onClick={() => setSheet("edit")}><Icon name="pencil" />Edit</button>
        <button type="button" className="menu-row" onClick={() => change.submit({ intent: "artwork" }, { method: "post" })}><Icon name="image" />Find another picture</button>
        {card.done && <button type="button" className="menu-row" onClick={() => change.submit({ intent: "undo" }, { method: "post" })}><Icon name="undo" />Take off the wall</button>}
        <button type="button" className="menu-row text-brand-text" onClick={() => { if (confirm(`Delete “${item.title}”? You can bring it back in the iPhone app, in Settings.`)) change.submit({ intent: "delete" }, { method: "post" }); }}><Icon name="trash" />Delete</button>
      </Menu>
  );

  return (
    <main className="pb-16 lg:edge lg:grid lg:min-h-dvh lg:grid-cols-2 lg:items-start lg:gap-16 lg:pt-28">
      <div className="absolute inset-x-5 top-[max(0.9rem,env(safe-area-inset-top))] z-20 flex justify-between md:inset-x-8 md:top-20 lg:hidden">
        <Link to={`/${category}`} onClick={back} aria-label="Back" className="round glass"><Icon name="back" /></Link>
        {more}
      </div>

      <div className="relative isolate h-[56dvh] max-h-[40rem] overflow-hidden lg:sticky lg:top-28 lg:h-[calc(100dvh-10rem)] lg:max-h-[52rem] lg:rounded-card">
        {place ? <Pic card={card} large eager className="size-full" style={{ viewTransitionName: "picture" }} /> : (
          <>
            <Pic card={card} eager className="absolute! -inset-[15%] -z-10 blur-3xl brightness-75" />
            <div className="grid size-full place-items-center px-6 pt-16 pb-6 lg:p-12">
              <Pic card={card} large eager className="aspect-[2/3] h-full max-h-[42rem] max-w-full rounded-poster shadow-[0_14px_40px_rgb(0_0_0/0.45)]" style={{ viewTransitionName: "picture" }} />
            </div>
          </>
        )}
      </div>

      <div className="mx-auto grid max-w-2xl gap-7 px-5 pt-7 *:min-w-0 lg:mx-0 lg:max-w-lg lg:px-0 lg:pt-0 lg:pb-16">
        <div className="-mb-3 hidden items-center justify-between lg:flex">
          <Link to={`/${category}`} onClick={back} className="-ml-1.5 inline-flex min-h-11 items-center gap-0.5 rounded-lg pr-2 text-brand-text"><Icon name="back" className="size-5" />Back</Link>
          {more}
        </div>
        <div>
          <Link to={spotPath({ category, list: card.group })} className="mb-1 inline-flex min-h-8 items-center gap-1.5 rounded-lg text-[0.9375rem] font-semibold" style={{ color: `var(--${category})` }}><Icon name={category} />{card.group}</Link>
          <h1 className="text-hero font-bold text-balance lg:text-[2.75rem] lg:leading-[1.1]">{item.title}</h1>
          <p className="mt-1.5 text-xl text-soft">{facts.filter(Boolean).join(" · ")}</p>
        </div>
        {reason && <p className="text-xl leading-snug"><span className="sr-only">Why you saved it: </span>{reason}</p>}

        {card.question && answer && (
          <button type="button" aria-expanded={turned} onClick={() => setTurned(!turned)} className="min-h-40 rounded-panel bg-panel p-5 text-left">
            <span className="block text-[0.9375rem] font-semibold text-soft">{turned ? "The idea" : "Guess first"}</span>
            <span key={String(turned)} className={`pop mt-2.5 block font-serif ${turned ? "text-xl leading-snug" : "text-[1.375rem] leading-tight font-bold"}`}>{turned ? answer : card.question}</span>
            {!turned && <span className="mt-3 flex items-center gap-1.5 text-[0.8125rem] text-soft"><Icon name="undo" className="size-4" />Tap to turn over</span>}
          </button>
        )}

        <div className="grid gap-3">
          {card.done ? (
            <p className="flex min-h-11 items-center justify-center gap-2 font-semibold"><Icon name="done" />On your wall{item.rating === 5 ? ". You loved it." : ""}</p>
          ) : (
            <>
              {place ? <a href={mapsURL({ title: item.title, line: area, region: item.genre, place: card.place })} target="_blank" rel="noreferrer" className="btn btn-main"><Icon name={c.goIcon} />{c.go}<span className="sr-only"> (opens Google Maps)</span></a>
                : <button type="button" className="btn btn-main" onClick={() => { if (category === "books") setSheet("read"); else { setTonight(item.id); navigate("/film-night", { viewTransition: true }); } }}><Icon name={c.goIcon} />{c.go}</button>}
              <div className="pair">
                <button type="button" aria-pressed={isKept} className="btn" onClick={() => (isKept ? unkeep(item.id) : keep(item.id))}><Icon name={isKept ? "bookmarkFill" : "bookmark"} />{isKept ? "Kept" : "Keep"}</button>
                <button type="button" className="btn" onClick={() => setSheet("done")}><Icon name="check" />Did it</button>
              </div>
            </>
          )}
          {source && <a href={source} target="_blank" rel="noreferrer" className="btn"><Icon name="out" />{source.includes("instagram.") ? "Open the Instagram post" : "Open the link"}</a>}
          {category === "watch" && <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent([item.title, card.year, "official trailer"].filter(Boolean).join(" "))}`} target="_blank" rel="noreferrer" className="btn"><Icon name="play" />Find the trailer on YouTube</a>}
        </div>

        {about && <section><h2 className="mb-1.5 font-semibold">About</h2><p className="leading-relaxed text-soft">{about}</p></section>}
        {credit != null && <p className="text-[0.8125rem] leading-[1.125rem] text-soft">{standIn && "The photo shows something similar, not this place. "}{credit}</p>}
      </div>

      {sheet === "edit" && (
        <Sheet label="Edit" onClose={() => setSheet(null)}>
          <h2 className="mb-6 text-[1.75rem] font-bold">Edit</h2>
          <ItemForm category={category} item={item} group={card.group} error={actionData && "error" in actionData ? actionData.error : undefined} />
        </Sheet>
      )}
      {sheet === "done" && <Done card={card} onClose={() => setSheet(null)} />}
      {sheet === "read" && <Reading onClose={() => setSheet(null)} onFinished={() => setSheet("done")} />}
    </main>
  );
}

/** One tap for the feeling, and it is on the wall. */
function Done({ card, onClose }: { card: Card; onClose: () => void }) {
  const save = useFetcher(), [turn, setTurn] = useState(false);
  const finish = (feeling: string) => {
    setTurn(true);
    unkeep(card.id);
    navigator.vibrate?.([12, 40, 24]);
    save.submit({ intent: "done", feeling }, { method: "post" });
  };
  useEffect(() => { if (turn && save.state === "idle" && save.data) { const t = setTimeout(() => onClose(), 1300); return () => clearTimeout(t); } }, [turn, save.state, save.data]);
  return (
    <Sheet label={`How was ${card.title}?`} onClose={() => onClose()}>
      <div className="grid justify-items-center gap-6 text-center">
        <div className="poster" data-open={turn}>
          <span className="turn aspect-[3/4]! w-48">
            <Pic card={card} large eager className="absolute!" />
            <span className={`front pic grid! place-content-center justify-items-center gap-2 text-white deep-${card.category}`}><Icon name="done" className="static! m-0! size-12 text-white!" /><span className="text-[1.375rem] font-bold">On your wall</span></span>
          </span>
        </div>
        <p role="status" className="sr-only">{turn ? "On your wall" : ""}</p>
        <div className={`grid w-full gap-3 ${turn ? "invisible" : ""}`}>
          <h2 className="mb-2 text-[1.375rem] font-bold text-balance">How was {card.title}?</h2>
          <button type="button" className="btn btn-main" onClick={() => finish("loved")}><Icon name="heart" />Loved it</button>
          <div className="pair">
            <button type="button" className="btn" onClick={() => finish("fine")}>It was fine</button>
            <button type="button" className="btn" onClick={() => finish("no")}>Not for me</button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}

const GOAL = 5 * 60;

/** Five quiet minutes. The screen has nothing else on it. */
function Reading({ onClose, onFinished }: { onClose: () => void; onFinished: () => void }) {
  const [began] = useState(() => Date.now()), [now, setNow] = useState(began), [read, setRead] = useState<number | null>(null);
  useEffect(() => {
    if (read !== null) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    let lock: { release(): Promise<void> } | undefined, gone = false;
    navigator.wakeLock?.request("screen").then((l) => { if (gone) l.release(); else lock = l; }, () => {});
    return () => { clearInterval(t); gone = true; lock?.release(); };
  }, [read]);
  const past = Math.floor((now - began) / 1000), left = Math.abs(GOAL - past), full = past >= GOAL;
  return (
    <Sheet label="Read 5 minutes" whole onClose={onClose}>
      <div className="mx-auto grid min-h-dvh max-w-md content-center justify-items-center gap-10 p-6 text-center">
        {read === null ? (
          <>
            <div className="relative grid size-64 place-items-center">
              <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
                <circle cx="50" cy="50" r="46" fill="none" stroke="#262626" strokeWidth="4" />
                <circle cx="50" cy="50" r="46" fill="none" stroke="#ffc24d" strokeWidth="4" strokeLinecap="round" pathLength="1" strokeDasharray={`${Math.min(1, past / GOAL + 0.002)} 2`} className="transition-[stroke-dasharray] duration-500 ease-linear" />
              </svg>
              <p><span role="timer" className="block font-round text-[3.4rem] leading-none font-semibold tabular-nums">{full && "+"}{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span><span className="mt-2 block text-soft">{full ? "Read on if you like" : "Open the book"}</span></p>
            </div>
            <button type="button" className="btn btn-main w-full" onClick={() => setRead(Math.max(1, Math.floor(past / 60)))}>{full ? "Done" : "Stop here"}</button>
          </>
        ) : (
          <div className="pop grid w-full gap-3">
            <h2 className="text-hero font-bold">{read} {read === 1 ? "minute" : "minutes"} read</h2>
            <p className="mb-6 text-xl text-soft">That is how books get finished.</p>
            <button type="button" className="btn btn-main" onClick={onClose}>Back to the book</button>
            <button type="button" className="btn btn-glass" onClick={onFinished}>I finished the book</button>
          </div>
        )}
      </div>
    </Sheet>
  );
}
