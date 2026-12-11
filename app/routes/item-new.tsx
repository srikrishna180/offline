import { and, eq, isNotNull } from "drizzle-orm";
import { data, redirect } from "react-router";
import type { Route } from "./+types/item-new";
import { db, schema } from "~/db/client.server";
import { CATEGORIES, isCategory } from "~/lib/categories";
import { readItemForm, refreshArtwork, uniqueError } from "~/lib/items.server";
import { ItemForm } from "~/components/ItemForm";
import { Sheet } from "~/components/Sheet";

export async function action({ params, request }: Route.ActionArgs) {
  if (!isCategory(params.category)) throw data("Not found", { status: 404 });
  const { title, values } = readItemForm(await request.formData());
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

export default function NewItem({ params, actionData }: Route.ComponentProps) {
  const category = params.category as keyof typeof CATEGORIES;
  return (
    <Sheet closeTo={`/${category}`} dark={category === "watch"}>
      <div className="p-6 sm:p-8">
        <h2 className="mb-6 font-display text-2xl font-bold tracking-tight">Add to {CATEGORIES[category].label}</h2>
        <ItemForm category={category} error={actionData && "error" in actionData ? actionData.error : undefined} />
      </div>
    </Sheet>
  );
}
