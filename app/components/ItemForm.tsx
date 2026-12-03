import { Form, useNavigation } from "react-router";
import type { Item } from "~/db/schema";
import { CATEGORIES, STATUS_KEYS, type Category } from "~/lib/categories";

const field =
  "w-full rounded-xl border-0 bg-black/[0.04] px-4 py-3 text-[15px] ring-1 ring-inset ring-black/5 placeholder:text-neutral-400 transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-white/[0.06] dark:ring-white/10 dark:focus:bg-white/10";

export function ItemForm({
  category,
  item,
  error,
  onCancel,
}: {
  category: Category;
  item?: Item;
  error?: string;
  onCancel?: () => void;
}) {
  const c = CATEGORIES[category];
  const busy = useNavigation().state === "submitting";

  return (
    <Form method="post" className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="intent" value={item ? "update" : "create"} />
      <label className="sm:col-span-2">
        <span className="mb-1.5 block text-xs font-medium text-neutral-500">Title</span>
        <input name="title" required autoFocus={!item} defaultValue={item?.title} className={field} />
      </label>
      <label>
        <span className="mb-1.5 block text-xs font-medium text-neutral-500">{c.subtitleLabel}</span>
        <input name="subtitle" defaultValue={item?.subtitle ?? ""} className={field} />
      </label>
      {c.kinds.length > 0 ? (
        <label>
          <span className="mb-1.5 block text-xs font-medium text-neutral-500">Type</span>
          <select name="kind" defaultValue={item?.kind ?? c.kinds[0]} className={field}>
            {c.kinds.map((k) => (
              <option key={k} value={k}>{k === "movie" ? "Movie" : "Series"}</option>
            ))}
          </select>
        </label>
      ) : (
        <label>
          <span className="mb-1.5 block text-xs font-medium text-neutral-500">Year</span>
          <input name="year" inputMode="numeric" defaultValue={item?.year ?? ""} className={field} />
        </label>
      )}
      <label>
        <span className="mb-1.5 block text-xs font-medium text-neutral-500">Status</span>
        <select name="status" defaultValue={item?.status ?? "todo"} className={field}>
          {STATUS_KEYS.map((k) => (
            <option key={k} value={k}>{c.statusLabels[k]}</option>
          ))}
        </select>
      </label>
      <label>
        <span className="mb-1.5 block text-xs font-medium text-neutral-500">{category === "travel" || category === "food" ? "Region" : "Genre"}</span>
        <input name="genre" defaultValue={item?.genre ?? ""} className={field} />
      </label>
      <label className="sm:col-span-2">
        <span className="mb-1.5 block text-xs font-medium text-neutral-500">
          Cover image URL <span className="text-neutral-400">(leave empty to find one automatically)</span>
        </span>
        <input name="imageUrl" type="url" defaultValue={item?.imageUrl ?? ""} className={field} />
      </label>
      <label className="sm:col-span-2">
        <span className="mb-1.5 block text-xs font-medium text-neutral-500">Notes</span>
        <textarea name="notes" rows={3} defaultValue={item?.notes ?? ""} className={field} />
      </label>
      {error && <p className="text-sm text-red-500 sm:col-span-2">{error}</p>}
      <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-full px-5 py-2.5 text-sm font-medium text-neutral-500 transition hover:bg-black/5 dark:hover:bg-white/10">
            Cancel
          </button>
        )}
        <button
          disabled={busy}
          className="rounded-full bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500 active:scale-[0.97] disabled:opacity-60"
        >
          {busy ? (item ? "Saving…" : "Adding…") : item ? "Save" : "Add"}
        </button>
      </div>
    </Form>
  );
}
