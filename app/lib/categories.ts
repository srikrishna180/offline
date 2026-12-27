export const CATEGORIES = {
  books: {
    label: "Books",
    go: "Read 5 minutes",
    goIcon: "timer",
    did: "I finished it",
    subtitleLabel: "Author",
    kinds: [],
    statusLabels: { todo: "Want to Read", doing: "Reading Now", done: "Finished" },
  },
  watch: {
    label: "Movies & TV",
    go: "Watch tonight",
    goIcon: "moon",
    did: "I watched it",
    subtitleLabel: "Director / Creator",
    kinds: ["movie", "series"],
    statusLabels: { todo: "Up Next", doing: "Watching", done: "Watched" },
  },
  travel: {
    label: "Travel",
    go: "Take me there",
    goIcon: "go",
    did: "I went there",
    subtitleLabel: "Location",
    kinds: [],
    statusLabels: { todo: "Wishlist", doing: "Planning", done: "Visited" },
  },
  food: {
    label: "Food",
    go: "Take me there",
    goIcon: "go",
    did: "I ate there",
    subtitleLabel: "Location",
    kinds: [],
    statusLabels: { todo: "To Try", doing: "Craving", done: "Tried" },
  },
} as const;

export type Category = keyof typeof CATEGORIES;
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[];

export const STATUS_KEYS = ["todo", "doing", "done"] as const;
export type Status = (typeof STATUS_KEYS)[number];

export function isCategory(v: unknown): v is Category {
  return typeof v === "string" && v in CATEGORIES;
}
