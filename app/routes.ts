import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

export default [
  route("login", "routes/login.tsx"),
  route("api/auth/*", "routes/api.auth.ts"),
  // Everything below requires an allowed Google account (see routes/_app.tsx).
  layout("routes/_app.tsx", [
    index("routes/home.tsx"),
    route(":category", "routes/category.tsx", [
      route("new", "routes/item-new.tsx"),
      route(":id", "routes/item.tsx"),
    ]),
  ]),
] satisfies RouteConfig;
