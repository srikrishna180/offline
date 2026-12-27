import { and, inArray, isNull } from "drizzle-orm";
import type { Route } from "./+types/cards";
import { db, schema } from "~/db/client.server";
import { toCard } from "~/lib/cards.server";

/** Cards by number, for the things you want (kept in the browser). */
export async function loader({ request }: Route.LoaderArgs) {
  const ids = (new URL(request.url).searchParams.get("ids") ?? "").split(",").map(Number).filter(Boolean).slice(0, 60);
  if (!ids.length) return { cards: [] };
  const rows = await db.select().from(schema.items).where(and(inArray(schema.items.id, ids), isNull(schema.items.deletedAt))).all();
  const cards = rows.map(toCard).filter((c) => !c.done);
  return { cards: ids.flatMap((id) => cards.find((c) => c.id === id) ?? []) };
}
