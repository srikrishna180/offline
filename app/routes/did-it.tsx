import { Link } from "react-router";
import type { Route } from "./+types/did-it";
import { allItems, toCard } from "~/lib/cards.server";
import { itemPath } from "~/lib/cards";
import { Icon } from "~/components/Icon";
import { Pic } from "~/components/Pic";

export const meta = () => [{ title: "Did it · Someday" }];

export async function loader() {
  const done = (await allItems()).filter((i) => i.status === "done").sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  return { done: done.map((i) => ({ ...toCard(i), loved: i.rating === 5 })) };
}

/** Starts empty. Fills with your life. */
export default function DidIt({ loaderData: { done } }: Route.ComponentProps) {
  return (
    <main className="edge pt-20 pb-36 md:pt-28">
      <h1 className="text-hero font-bold">Did it</h1>
      <p className="mt-3 max-w-md text-xl text-soft">{done.length ? `${done.length} ${done.length === 1 ? "thing" : "things"} you really did.` : "Do one thing from your list. It hangs here first."}</p>
      {!done.length && <Link to="/" viewTransition className="btn btn-main mt-6 w-full sm:w-auto">Find the first one</Link>}
      <ul className="mt-8 grid grid-cols-3 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] sm:gap-4">
        {done.map((c) => (
          <li key={c.id}>
            <Link to={itemPath(c)} viewTransition className="tile relative block rounded-poster">
              <Pic card={c} className="aspect-[3/4] rounded-poster" />
              <span className="absolute inset-x-0 bottom-0 rounded-b-poster bg-gradient-to-t from-black/80 p-2 pt-8 text-xs font-semibold text-white sm:text-sm"><span className="line-clamp-2">{c.title}</span></span>
              {c.loved && <span className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-black/45 text-white"><Icon name="heart" className="size-4" /><span className="sr-only">Loved it</span></span>}
            </Link>
          </li>
        ))}
        {Array.from({ length: Math.max(0, 9 - done.length) }, (_, i) => <li key={`e${i}`} aria-hidden className="aspect-[3/4] rounded-poster border-[1.5px] border-dashed border-line" />)}
      </ul>
    </main>
  );
}
