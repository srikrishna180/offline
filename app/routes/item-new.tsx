import { and, eq, isNotNull } from "drizzle-orm";
import { data, Link, redirect } from "react-router";
import type { Route } from "./+types/item-new";
import { db, schema } from "~/db/client.server";
import { CATEGORIES, isCategory } from "~/lib/categories";
import { readItemForm, refreshArtwork, uniqueError } from "~/lib/items.server";
import { ItemForm } from "~/components/ItemForm";
import { Icon } from "~/components/Icon";

export async function action({ params, request }: Route.ActionArgs) {
  if (!isCategory(params.category)) throw data("Not found", { status: 404 });
  const { title, values } = readItemForm(await request.formData(), params.category);
  if (!title) return data({ error: "Title is required" }, { status: 400 });
  let id: number;
  // Re-adding something that was deleted brings the old row back instead of
  // failing on the unique (category, title) index.
  const deleted = await db
    .select({ id: schema.items.id })
    .from(schema.items)
    .where(and(eq(schema.items.category, params.category), eq(schema.items.title, title), isNotNull(schema.items.deletedAt)))
    .get();
  if (deleted) {
    await db.update(schema.items).set({ ...values, deletedAt: null }).where(eq(schema.items.id, deleted.id)).run();
    await refreshArtwork(deleted.id);
    return redirect(`/${params.category}/${deleted.id}`);
  }
  try {
    id = (await db.insert(schema.items).values({ ...values, category: params.category }).returning({ id: schema.items.id }).get())!.id;
  } catch (e) {
    return uniqueError(e, title);
  }
  await refreshArtwork(id);
  return redirect(`/${params.category}/${id}`);
}

export const meta = () => [{ title: "Add · Someday" }];

export function loader({ params }: Route.LoaderArgs) {
  if (!isCategory(params.category)) throw data("Not found", { status: 404 });
  return null;
}

export default function NewItem({ params, actionData }: Route.ComponentProps) {
  const category = params.category as keyof typeof CATEGORIES;
  return (
    <main className="mx-auto max-w-xl px-5 pt-[max(0.9rem,env(safe-area-inset-top))] pb-16 md:pt-28">
      <Link to={`/${category}`} className="-ml-1.5 inline-flex min-h-11 items-center gap-0.5 rounded-lg pr-2 text-brand-text"><Icon name="back" className="size-5" />{CATEGORIES[category].label}</Link>
      <h1 className="mt-1 mb-6 text-hero font-bold">Add to {CATEGORIES[category].label}</h1>
      <ItemForm category={category} error={actionData && "error" in actionData ? actionData.error : undefined} />
    </main>
  );
}
