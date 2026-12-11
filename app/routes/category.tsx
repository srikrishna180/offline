import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { data, Outlet } from "react-router";
import type { Route } from "./+types/category";
import { db, schema } from "~/db/client.server";
import { CATEGORIES, isCategory, type Category } from "~/lib/categories";
import { BooksView } from "~/components/views/BooksView";
import { WatchView } from "~/components/views/WatchView";
import { GridView } from "~/components/views/GridView";

export function meta({ loaderData: data }: Route.MetaArgs) {
  return [{ title: data ? `${CATEGORIES[data.category].label} · Someday` : "Not found" }];
}

export async function loader({ params }: Route.LoaderArgs) {
  if (!isCategory(params.category)) throw data("Not found", { status: 404 });
  const items = await db
    .select()
    .from(schema.items)
    .where(and(eq(schema.items.category, params.category), isNull(schema.items.deletedAt)))
    .orderBy(desc(schema.items.createdAt), asc(schema.items.id))
    .all();
  return { category: params.category as Category, items };
}


export default function CategoryPage({ loaderData }: Route.ComponentProps) {
  const { category, items } = loaderData;
  return (
    <>
      {category === "books" ? (
        <BooksView items={items} />
      ) : category === "watch" ? (
        <WatchView items={items} />
      ) : (
        <GridView category={category} items={items} />
      )}
      <Outlet />
    </>
  );
}
