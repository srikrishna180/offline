import { useState } from "react";
import { Link, useNavigate } from "react-router";
import type { Route } from "./+types/film-night";
import { allCards, rank } from "~/lib/cards.server";
import { itemPath, length, MOODS, type Card } from "~/lib/cards";
import { setTonight, useMine } from "~/lib/mine";
import { Icon } from "~/components/Icon";
import { Pic } from "~/components/Pic";

export const meta = () => [{ title: "Film night · Someday" }];
export const loader = async () => ({ films: rank(await allCards("watch"), 1.5) });
/** The three posters stay on the table. */
export const shouldRevalidate = () => false;

export default function FilmNight({ loaderData: { films } }: Route.ComponentProps) {
  const [mood, setMood] = useState<(typeof MOODS)[number] | null>(null);
  const [three, setThree] = useState<Card[]>([]);
  const [open, setOpen] = useState<number[]>([]);
  const [seen, setSeen] = useState<number[]>([]);
  const { tonight } = useMine(), navigate = useNavigate();
  const chosen = films.find((f) => f.id === tonight);

  const dealThree = (m: (typeof MOODS)[number]) => {
    const all = films.filter((f) => f.groups.join().includes(m.group));
    const fresh = all.filter((f) => !seen.includes(f.id)), next = (fresh.length >= 3 ? fresh : all).slice(0, 3);
    setSeen((s) => (fresh.length >= 3 ? [...s, ...next.map((f) => f.id)] : next.map((f) => f.id)));
    setMood(m); setThree(next); setOpen([]);
  };
  const close = () => ((history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate("/"));
  const all = open.length === three.length;

  return (
    <main className="night relative grid min-h-dvh content-center bg-gradient-to-b from-[#31081f] via-black via-45% to-black px-6 py-24">
      <div className="absolute inset-x-5 top-[max(0.9rem,env(safe-area-inset-top))] flex justify-between md:inset-x-8">
        <button type="button" onClick={close} aria-label="Close" className="round glass"><Icon name="x" /></button>
        {mood && !chosen && <button type="button" onClick={() => setMood(null)} className="btn btn-glass min-h-11! rounded-full! py-2!">Other mood</button>}
      </div>
      {chosen ? (
        <div className="pop mx-auto grid max-w-md justify-items-center gap-6 text-center">
          <Pic card={chosen} large eager className="aspect-[2/3] h-[min(25rem,46dvh)] rounded-[22px] shadow-2xl" />
          <div>
            <p className="text-soft">Your film</p>
            <h1 className="mt-1 text-hero font-bold text-balance"><Link to={itemPath(chosen)} viewTransition className="underline-offset-4 hover:underline">{chosen.title}</Link></h1>
            {chosen.minutes && <p className="mt-1.5 text-soft">Start at 8 pm, done by {end(chosen.minutes)}.</p>}
          </div>
          <div className="pair w-full">
            <button type="button" className="btn btn-glass" onClick={() => { setTonight(null); setMood(null); }}>Pick another</button>
            <button type="button" className="btn btn-white" onClick={close}>Enjoy it</button>
          </div>
        </div>
      ) : !mood ? (
        <div className="mx-auto w-full max-w-md">
          <h1 className="mb-7 text-hero font-bold">What do you feel like tonight?</h1>
          <div className="grid gap-4">
            {MOODS.map((m) => <button key={m.key} type="button" onClick={() => dealThree(m)} className="btn btn-glass min-h-16! justify-start! rounded-full! px-7! text-xl"><Icon name={m.icon} />{m.label}</button>)}
          </div>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-2xl text-center">
          <h1 className="mb-8 text-hero font-bold" aria-live="polite">{!three.length ? "No films left in this mood." : all ? "Keep one" : "Turn them over"}</h1>
          <div className="grid grid-cols-3 gap-3 sm:gap-6">
            {three.map((f) => {
              const up = open.includes(f.id);
              return (
                <button key={f.id} type="button" data-open={up} aria-label={up ? `${f.title}. ${all ? "Keep for tonight" : "Turn the others over first"}` : "Poster face down. Turn over"} className="poster rounded-poster"
                  onClick={() => (up ? all && setTonight(f.id) : setOpen([...open, f.id]))}>
                  <span className="turn">
                    <span className="grid place-items-center bg-gradient-to-b from-[#d33a5c] to-[#6b1030] text-4xl font-bold text-white/85">?</span>
                    <span className="front"><Pic card={f} eager sizes="(min-width: 40rem) 13rem, 30vw" className="size-full rounded-poster" /></span>
                  </span>
                  <span className={`mt-2.5 block min-h-16 transition-opacity duration-500 ${up ? "" : "opacity-0"}`}>
                    <span className="line-clamp-2 text-[0.9375rem] leading-5 font-semibold">{f.title}</span>
                    <span className="text-[0.8125rem] text-soft">{f.minutes ? length(f.minutes) : f.year}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className={`mt-6 grid justify-items-center gap-5 ${all ? "" : "invisible"}`}>
            <p className="text-soft">Tap the one you want tonight.</p>
            <button type="button" className="btn btn-glass w-full max-w-sm" onClick={() => dealThree(mood)}>Three others</button>
          </div>
        </div>
      )}
    </main>
  );
}

const end = (minutes: number) => new Date(2000, 0, 1, 20, minutes).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" });
