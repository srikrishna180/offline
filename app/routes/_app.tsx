import { useState } from "react";
import { NavLink, Link, Outlet, createContext, useNavigate, useNavigation, useParams } from "react-router";
import type { Route } from "./+types/_app";
import { requireUser } from "~/lib/auth.server";
import { authClient } from "~/lib/auth.client";
import { CATEGORIES, CATEGORY_KEYS } from "~/lib/categories";

type User = Awaited<ReturnType<typeof requireUser>>;
const userContext = createContext<User>();

/** Every page inside this layout needs an allowed, signed-in Google account. */
export const middleware: Route.MiddlewareFunction[] = [
  async ({ request, context }) => {
    context.set(userContext, await requireUser(request));
  },
];

export function loader({ context }: Route.LoaderArgs) {
  const u = context.get(userContext);
  return { user: { name: u.name, email: u.email, image: u.image ?? null } };
}

function UserMenu({ user }: { user: { name: string; email: string; image?: string | null } }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  return (
    <div className="relative shrink-0">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-neutral-300 text-xs font-semibold ring-1 ring-black/10 dark:bg-neutral-700"
        aria-label="Account"
      >
        {user.image ? <img src={user.image} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : user.name.slice(0, 1)}
      </button>
      {open && (
        <div className="absolute right-0 top-10 w-56 animate-scale-in rounded-2xl bg-white p-2 text-sm text-neutral-900 shadow-xl ring-1 ring-black/5 dark:bg-neutral-900 dark:text-white dark:ring-white/10">
          <p className="truncate px-3 pt-1 font-medium">{user.name}</p>
          <p className="truncate px-3 pb-2 text-xs text-neutral-500">{user.email}</p>
          <button
            onClick={async () => {
              await authClient.signOut();
              navigate("/login", { replace: true });
            }}
            className="w-full rounded-xl px-3 py-2 text-left hover:bg-black/5 dark:hover:bg-white/10"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function Header({ user }: { user: { name: string; email: string; image?: string | null } }) {
  const { category } = useParams();
  const dark = category === "watch";
  const nav = useNavigation();
  const loading = nav.state === "loading" && !nav.location?.pathname.startsWith(`/${category}/`);

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-2xl backdrop-saturate-150 transition-colors duration-500 ${
        dark
          ? "dark border-white/10 bg-black/60 text-white"
          : "border-black/5 bg-[#f5f5f7]/75 dark:border-white/10 dark:bg-[#0b0b0c]/70"
      }`}
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4 sm:px-8">
        <Link to="/" viewTransition className="font-display text-[17px] font-semibold tracking-tight">
          Someday
        </Link>
        <nav className="no-scrollbar -mx-1 flex flex-1 justify-end gap-1 overflow-x-auto px-1 sm:justify-center">
          {CATEGORY_KEYS.map((k) => (
            <NavLink
              key={k}
              to={`/${k}`}
              viewTransition
              className={({ isActive }) =>
                `whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all duration-300 ${
                  isActive
                    ? "bg-neutral-900 text-white shadow-sm dark:bg-white dark:text-black"
                    : "text-neutral-500 hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white"
                }`
              }
            >
              {CATEGORIES[k].label}
            </NavLink>
          ))}
        </nav>
        <UserMenu user={user} />
      </div>
      <div
        className={`absolute inset-x-0 bottom-0 h-0.5 origin-left bg-blue-500 transition-transform duration-500 ease-out ${
          loading ? "scale-x-75" : "scale-x-0"
        }`}
      />
    </header>
  );
}

export default function AppLayout({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <Header user={loaderData.user} />
      <Outlet />
    </>
  );
}
