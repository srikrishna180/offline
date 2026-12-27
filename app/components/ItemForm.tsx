import { Form, useNavigation } from "react-router";
import type { Item } from "~/db/schema";
import { GROUPS, isPlace } from "~/lib/cards";
import { CATEGORIES, STATUS_KEYS, type Category } from "~/lib/categories";

function Label({ text, help, wide, children }: { text: string; help?: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={wide ? "sm:col-span-2" : ""}>
      <span className="mb-1.5 block text-[0.9375rem] font-semibold">{text}{help && <span className="font-normal text-soft"> {help}</span>}</span>
      {children}
    </label>
  );
}

export function ItemForm({ category, item, group, error }: { category: Category; item?: Item; group?: string; error?: string }) {
  const c = CATEGORIES[category], place = category === "travel" || category === "food";
  const busy = useNavigation().state === "submitting";
  return (
    <Form method="post" className="grid gap-5 sm:grid-cols-2">
      <input type="hidden" name="intent" value={item ? "update" : "create"} />
      {error && <p role="alert" className="rounded-2xl bg-panel p-4 font-semibold text-brand-text sm:col-span-2">{error}</p>}
      <Label text="Name" wide><input name="title" required autoFocus={!item} defaultValue={item?.title} className="field" /></Label>
      <Label text="Why do you want this?" help="Your own words, or a link" wide><textarea name="notes" rows={3} defaultValue={item?.notes ?? ""} className="field" /></Label>
      <Label text="Group" wide>
        <select name="group" required={!item} defaultValue={group && GROUPS[category].includes(group) ? group : ""} className="field">
          <option value="">Choose a group</option>
          {GROUPS[category].map((g) => <option key={g}>{g}</option>)}
        </select>
      </Label>
      <Label text={c.subtitleLabel}><input name="subtitle" defaultValue={item?.subtitle ?? ""} placeholder={isPlace({ category }) ? "Noosa, Queensland" : undefined} className="field" /></Label>
      <Label text={place ? "Region" : "Genre"}><input name="genre" defaultValue={item?.genre ?? ""} className="field" /></Label>
      {c.kinds.length > 0 && (
        <Label text="Type">
          <select name="kind" defaultValue={item?.kind ?? c.kinds[0]} className="field">{c.kinds.map((k) => <option key={k} value={k}>{k === "movie" ? "Film" : "Series"}</option>)}</select>
        </Label>
      )}
      {place ? <input type="hidden" name="year" value={item?.year ?? ""} /> : <Label text="Year"><input name="year" inputMode="numeric" defaultValue={item?.year ?? ""} className="field" /></Label>}
      <Label text="Where you are with it">
        <select name="status" defaultValue={item?.status ?? "todo"} className="field">{STATUS_KEYS.map((k) => <option key={k} value={k}>{c.statusLabels[k]}</option>)}</select>
      </Label>
      <Label text="Picture link" help="Empty: Someday looks for one" wide><input name="imageUrl" inputMode="url" defaultValue={item?.imageUrl ?? ""} className="field" /></Label>
      <button disabled={busy} className="btn btn-main sm:col-span-2">{busy ? "Saving" : item ? "Save" : "Add"}</button>
    </Form>
  );
}
