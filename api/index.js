// Vercel serverless function: hands every non-static request to React Router.
// Static assets (build/client: JS, CSS, /images) are served by Vercel's CDN first.
import { createRequestHandler } from "react-router";

let handler;
export default {
  async fetch(request) {
    try {
      handler ??= createRequestHandler(await import("../build/server/index.js"), "production");
      return await handler(request);
    } catch (error) {
      // Shows up in Vercel → Logs; keeps the real cause visible instead of a bare 500.
      console.error("Request failed:", error);
      handler = undefined;
      return new Response(`Server error: ${String(error?.message ?? error).slice(0, 300)}`, { status: 500 });
    }
  },
};
