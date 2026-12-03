export const CATEGORIES = {
  books: {
    label: "Books",
    emoji: "📚",
    subtitleLabel: "Author",
    kinds: [],
    statusLabels: { todo: "Want to Read", doing: "Reading Now", done: "Finished" },
  },
  watch: {
    label: "Movies & TV",
    emoji: "🎬",
    subtitleLabel: "Director / Creator",
    kinds: ["movie", "series"],
    statusLabels: { todo: "Up Next", doing: "Watching", done: "Watched" },
  },
  travel: {
    label: "Travel",
    emoji: "✈️",
    subtitleLabel: "Country / Region",
    kinds: [],
    statusLabels: { todo: "Wishlist", doing: "Planning", done: "Visited" },
  },
  food: {
    label: "Food",
    emoji: "🍜",
    subtitleLabel: "Cuisine / Place",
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

export function statusLabel(category: Category, status: string) {
  return CATEGORIES[category].statusLabels[status as Status] ?? status;
}
