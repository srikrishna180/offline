import { and, eq, isNull } from "drizzle-orm";
import { useEffect, useState } from "react";
import { data, Form, redirect, useFetcher } from "react-router";
import type { Route } from "./+types/item";
import { db, schema } from "~/db/client.server";
import type { Item } from "~/db/schema";
import { CATEGORIES, isCategory, STATUS_KEYS, type Category } from "~/lib/categories";
import { readItemForm, refreshArtwork, uniqueError } from "~/lib/items.server";
import { Cover } from "~/components/Cover";
import { ItemForm } from "~/components/ItemForm";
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
  return { item: await getItem(params.category, params.id) };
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
    case "status": {
      const status = String(form.get("status"));
      if (STATUS_KEYS.includes(status as any)) await db.update(schema.items).set({ status }).where(where).run();
      return { ok: true };
    }
    case "rating": {
      const rating = Number(form.get("rating"));
      await db.update(schema.items).set({ rating: rating >= 1 && rating <= 5 ? rating : null }).where(where).run();
      return { ok: true };
    }
    case "artwork":
      await refreshArtwork(item.id, true);
      return { ok: true };
    case "update": {
      const { title, values } = readItemForm(form);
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

/** Turns URLs in notes into links. */
function Linkify({ text }: { text: string }) {
  return (
    <>
      {text.split(/(https?:\/\/\S+)/g).map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <a key={i} href={part} target="_blank" rel="noreferrer" className="break-all text-blue-500 hover:underline">
            {part.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}

export function StatusControl({ item, category }: { item: Item; category: Category }) {
  const fetcher = useFetcher();
  const current = (fetcher.formData?.get("status") as string) ?? item.status;
  return (
    <div className="inline-flex rounded-full bg-black/[0.06] p-1 dark:bg-white/10">
      {STATUS_KEYS.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => fetcher.submit({ intent: "status", status: k }, { method: "post", action: `/${category}/${item.id}` })}
          className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all duration-300 ${
            current === k
              ? "bg-white text-neutral-900 shadow-sm dark:bg-white/20 dark:text-white"
              : "text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
          }`}
        >
          {CATEGORIES[category].statusLabels[k]}
        </button>
      ))}
    </div>
  );
}

function Rating({ item }: { item: Item }) {
  const fetcher = useFetcher();
  const [hover, setHover] = useState(0);
  const value = Number(fetcher.formData?.get("rating") ?? item.rating ?? 0);
  return (
    <div className="flex" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onMouseEnter={() => setHover(n)}
          onClick={() => fetcher.submit({ intent: "rating", rating: n === value ? 0 : n }, { method: "post" })}
          className={`px-0.5 text-xl transition-transform duration-200 hover:scale-125 ${
            n <= (hover || value) ? "text-amber-400" : "text-neutral-300 dark:text-neutral-600"
          }`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

export default function ItemSheet({ loaderData, actionData }: Route.ComponentProps) {
  const { item } = loaderData;
  const category = item.category as Category;
  const [editing, setEditing] = useState(false);
  const artwork = useFetcher();
  const isBook = category === "books";
  useEffect(() => {
    if (actionData && "saved" in actionData) setEditing(false);
  }, [actionData]);
  const meta = [item.kind && (item.kind === "series" ? "Series" : "Movie"), item.year, item.genre].filter(Boolean);

  if (editing) {
    return (
      <Sheet closeTo={`/${category}`} dark={category === "watch"}>
        <div className="p-6 sm:p-8">
          <h2 className="mb-6 font-display text-2xl font-bold tracking-tight">Edit</h2>
          <ItemForm
            key={item.id}
            category={category}
            item={item}
            error={actionData && "error" in actionData ? actionData.error : undefined}
            onCancel={() => setEditing(false)}
          />
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet closeTo={`/${category}`} dark={category === "watch"} wide>
      {/* Header with blurred artwork backdrop */}
      <div className="relative overflow-hidden">
        {item.imageUrl && (
          <img src={item.imageUrl} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-125 object-cover opacity-50 blur-3xl saturate-150" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-white dark:to-[#1c1c1e]" />
        <div className="relative flex flex-col items-center gap-6 px-6 pb-6 pt-10 text-center sm:flex-row sm:items-end sm:px-8 sm:pt-12 sm:text-left">
          <Cover
            key={item.imageUrl ?? ""}
            src={item.imageUrl}
            title={item.title}
            subtitle={item.subtitle}
            eager
            variant={isBook ? "book" : "poster"}
            className={`aspect-[2/3] w-40 shrink-0 animate-scale-in shadow-[0_20px_50px_-12px_rgba(0,0,0,0.55)] sm:w-48 ${isBook ? "rounded-[4px]" : "rounded-xl"}`}
          />
          <div className="min-w-0 animate-rise [animation-delay:80ms]">
            {meta.length > 0 && <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{meta.join(" · ")}</p>}
            <h2 className={`mt-1 text-2xl font-bold leading-tight tracking-tight sm:text-3xl ${isBook ? "font-serif" : "font-display"}`}>{item.title}</h2>
            {item.subtitle && <p className="mt-1 text-neutral-500">{item.subtitle}</p>}
            <div className="mt-3 flex justify-center sm:justify-start">
              <Rating item={item} />
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-6 px-6 pb-8 sm:px-8">
        <StatusControl item={item} category={category} />

        {item.description && (
          <section>
            <h3 className="mb-1.5 text-sm font-semibold">About</h3>
            <p className="text-[15px] leading-relaxed text-neutral-600 dark:text-neutral-300">{item.description}</p>
          </section>
        )}
        {item.notes && (
          <section>
            <h3 className="mb-1.5 text-sm font-semibold">Notes</h3>
            <p className="whitespace-pre-line text-[15px] leading-relaxed text-neutral-600 dark:text-neutral-300">
              <Linkify text={item.notes} />
            </p>
          </section>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t border-black/5 pt-5 dark:border-white/10">
          <button onClick={() => setEditing(true)} className="rounded-full bg-black/[0.06] px-4 py-2 text-sm font-medium transition hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15">
            Edit
          </button>
          <artwork.Form method="post">
            <input type="hidden" name="intent" value="artwork" />
            <button disabled={artwork.state !== "idle"} className="rounded-full bg-black/[0.06] px-4 py-2 text-sm font-medium transition hover:bg-black/10 disabled:opacity-50 dark:bg-white/10 dark:hover:bg-white/15">
              {artwork.state !== "idle" ? "Finding artwork…" : "Find artwork"}
            </button>
          </artwork.Form>
          <Form
            method="post"
            className="ml-auto"
            onSubmit={(e) => {
              if (!confirm(`Delete "${item.title}"?`)) e.preventDefault();
            }}
          >
            <input type="hidden" name="intent" value="delete" />
            <button className="rounded-full px-4 py-2 text-sm font-medium text-red-500 transition hover:bg-red-500/10">Delete</button>
          </Form>
        </div>
      </div>
    </Sheet>
  );
}
