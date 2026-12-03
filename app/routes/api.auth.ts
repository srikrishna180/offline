import type { Route } from "./+types/api.auth";
import { auth } from "~/lib/auth.server";

// Better Auth's endpoints: /api/auth/sign-in/social, /api/auth/callback/google, …
export const loader = ({ request }: Route.LoaderArgs) => auth.handler(request);
export const action = ({ request }: Route.ActionArgs) => auth.handler(request);
