import { Link } from "react-router";
import type { Route } from "./+types/credits";
import { allItems, extraOf, pictureOf } from "~/lib/cards.server";
import { itemPath } from "~/lib/cards";

export const meta = () => [{ title: "Picture credits · Someday" }];

export async function loader() {
  const rows = (await allItems()).filter((i) => extraOf(i.id).credit && pictureOf(i)?.sharp);
  return { rows: rows.map((i) => ({ id: i.id, category: i.category, title: i.title, credit: extraOf(i.id).credit! })).sort((a, b) => a.title.localeCompare(b.title)) };
}

export default function Credits({ loaderData }: Route.ComponentProps) {
  return (
    <main className="edge pt-20 pb-36 md:pt-28">
      <h1 className="text-hero font-bold">Picture credits</h1>
      <p className="mt-2 max-w-xl text-xl text-soft">These people share their photos for free. Most photos come from Wikimedia Commons and are cut to fit.</p>
      <ul className="mt-8 max-w-2xl divide-y divide-line">
        {loaderData.rows.map((r) => (
          <li key={r.id} className="py-3"><Link to={itemPath(r)} className="font-semibold underline-offset-4 hover:underline">{r.title}</Link><p className="text-[0.9375rem] text-soft">{r.credit}</p></li>
        ))}
      </ul>
    </main>
  );
}
