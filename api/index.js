// Vercel serverless function: hands every non-static request to React Router.
// Static assets (build/client: JS, CSS, /images) are served by Vercel's CDN first.
import { createRequestHandler } from "react-router";
import * as build from "../build/server/index.js";

const handler = createRequestHandler(build, "production");

export default { fetch: (request) => handler(request) };
