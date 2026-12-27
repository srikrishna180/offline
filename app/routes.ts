import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

export default [
  route("login", "routes/login.tsx"),
  route("api/auth/*", "routes/api.auth.ts"),
  route("claude", "routes/claude.ts"), // has its own key
  // Everything below requires an allowed Google account (see routes/_app.tsx).
  layout("routes/_app.tsx", [
    index("routes/today.tsx"),
    route("browse", "routes/browse.tsx"),
    route("did-it", "routes/did-it.tsx"),
    route("search", "routes/search.tsx"),
    route("film-night", "routes/film-night.tsx"),
    route("credits", "routes/credits.tsx"),
    route("cards", "routes/cards.ts"),
    route(":category", "routes/category.tsx"),
    route(":category/new", "routes/item-new.tsx"),
    route(":category/:id", "routes/item.tsx"),
  ]),
] satisfies RouteConfig;
