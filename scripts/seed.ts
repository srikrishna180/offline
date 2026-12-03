/**
 * Seeds the DB from markdown files in ./content.
 *
 *   content/books.md   content/watch.md (or movies.md / series.md)
 *   content/travel.md  content/food.md
 *
 * Every list item ("- ", "* ", "1. ") becomes an entry:
 *   - [x] Title (2013) — Subtitle   ([x] = done; "(2013)" is stored as the year)
 *     indented lines below an item become its notes
 * A "## Series" / "## Movies" heading sets the kind for watch items below it;
 * in travel/food a "## Region" heading is stored as each item's region (genre).
 * Re-running is safe: existing (category, title) pairs are skipped.
 */
import fs from "node:fs";
import path from "node:path";
import { db, schema } from "../app/db/client.server";
import type { Category } from "../app/lib/categories";

const FILE_TO_CATEGORY: Record<string, Category> = {
  books: "books", book: "books",
  watch: "watch", movies: "watch", movie: "watch", series: "watch", shows: "watch",
  travel: "travel", travelling: "travel", traveling: "travel", places: "travel",
  food: "food", foods: "food",
};

const dir = path.resolve(process.argv[2] ?? "content");
if (!fs.existsSync(dir)) {
  console.error(`No content folder at ${dir}`);
  process.exit(1);
}

let added = 0, skipped = 0;
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".md") && f.toLowerCase() !== "readme.md")) {
  const base = path.basename(file, ".md").toLowerCase();
  const category = FILE_TO_CATEGORY[base];
  if (!category) {
    console.warn(`Skipping ${file}: unknown category (rename to one of ${Object.keys(FILE_TO_CATEGORY).join(", ")})`);
    continue;
  }
  let kind: string | null = base === "series" ? "series" : category === "watch" ? "movie" : null;
  let region: string | null = null; // travel/food: a "## Japan" heading is stored as the item's region (genre)

  type Entry = { title: string; subtitle: string | null; kind: string | null; genre: string | null; year: number | null; done: boolean; notes: string[] };
  const entries: Entry[] = [];
  for (const raw of fs.readFileSync(path.join(dir, file), "utf8").split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const heading = line.match(/^#+\s+(.*)/);
    if (heading) {
      if (category === "watch" && /series|show/i.test(heading[1])) kind = "series";
      else if (category === "watch" && /movie|film/i.test(heading[1])) kind = "movie";
      else if ((category === "travel" || category === "food") && line.startsWith("## ")) region = heading[1].trim();
      continue;
    }
    const m = /^\s/.test(raw) ? null : line.match(/^(?:[-*+]|\d+[.)])\s+(?:\[( |x|X)\]\s+)?(.+)$/);
    if (!m) {
      entries.at(-1)?.notes.push(line); // indented line = note for the previous item
      continue;
    }
    const text = m[2].replace(/\*\*|__/g, "").trim();
    const [rawTitle, subtitle] = text.split(/\s+[—–]\s+(?=[^:]*$)/, 2).map((s) => s.trim());
    // "Her (2013)" → title "Her", year 2013
    const ym = rawTitle.match(/^(.*?)\s*\((\d{4})\)$/);
    const title = ym ? ym[1] : rawTitle;
    entries.push({ title, subtitle: subtitle || null, kind, genre: region, year: ym ? Number(ym[2]) : null, done: m[1]?.toLowerCase() === "x", notes: [] });
  }

  for (const e of entries) {
    const res = await db
      .insert(schema.items)
      .values({
        category,
        title: e.title,
        subtitle: e.subtitle,
        kind: e.kind,
        genre: e.genre,
        year: e.year,
        status: e.done ? "done" : "todo",
        notes: e.notes.join("\n") || null,
      })
      .onConflictDoNothing()
      .run();
    res.rowsAffected ? added++ : skipped++;
  }
}
console.log(`Seeded ${added} item(s), skipped ${skipped} existing.`);
