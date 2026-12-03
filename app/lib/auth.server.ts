import "~/lib/env.server";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { redirect } from "react-router";
import { db, schema } from "~/db/client.server";

/** Only these Google accounts can sign in (comma-separated ALLOWED_EMAILS). */
const allowed = new Set(
  (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
);
export const isAllowed = (email?: string | null) => !!email && allowed.has(email.toLowerCase());

/**
 * Public URL of the app. Locally BETTER_AUTH_URL (http://localhost:5180).
 * On Vercel a leftover localhost value is ignored in favour of the production
 * domain (offline.srikrishna.au), which Vercel exposes as VERCEL_PROJECT_PRODUCTION_URL.
 */
function siteURL() {
  const configured = process.env.BETTER_AUTH_URL;
  if (process.env.VERCEL && (!configured || configured.includes("localhost"))) {
    delete process.env.BETTER_AUTH_URL; // Better Auth would read it on its own
    const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
    return host ? `https://${host}` : undefined;
  }
  return configured;
}

const deny = () => {
  throw new APIError("FORBIDDEN", { message: "not_allowed" });
};

export const auth = betterAuth({
  secret: process.env.BETTER_AUTH_SECRET,
  // Locally: BETTER_AUTH_URL (http://localhost:5180). On Vercel a leftover
  // localhost value is ignored and the URL comes from the incoming request,
  // so the custom domain and *.vercel.app both work.
  baseURL: siteURL(),
  trustedOrigins: ["https://offline.srikrishna.au", "http://localhost:5180"],
  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification },
  }),
  emailAndPassword: { enabled: false },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      prompt: "select_account",
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  // Gatekeeping happens in the database layer, so nobody outside the list
  // ever gets a user row or a session — even if they finish Google sign-in.
  databaseHooks: {
    user: {
      create: { before: async (user) => (isAllowed(user.email) ? { data: user } : deny()) },
    },
    session: {
      create: {
        before: async (session) => {
          const u = await db.query.user.findFirst({ where: (t, { eq }) => eq(t.id, session.userId) });
          return isAllowed(u?.email) ? { data: session } : deny();
        },
      },
    },
  },
  onAPIError: { errorURL: "/login" },
});

/** Signed-in, still-allowed user, or null. */
export async function getUser(request: Request) {
  const s = await auth.api.getSession({ headers: request.headers });
  return s && isAllowed(s.user.email) ? s.user : null;
}

/** Redirects to /login unless the request comes from an allowed user. */
export async function requireUser(request: Request) {
  const user = await getUser(request);
  if (!user) {
    const { pathname, search } = new URL(request.url);
    throw redirect(`/login?next=${encodeURIComponent(pathname + search)}`);
  }
  return user;
}
