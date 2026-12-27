import { Link, NavLink, Outlet, createContext, useLocation, useNavigate, useNavigation, useParams } from "react-router";
import type { Route } from "./+types/_app";
import { requireUser } from "~/lib/auth.server";
import { authClient } from "~/lib/auth.client";
import { CATEGORIES, CATEGORY_KEYS } from "~/lib/categories";
import { Icon } from "~/components/Icon";
import { Menu } from "~/components/Menu";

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

const TABS = [
  { to: "/", label: "Today", icon: "today" },
  { to: "/browse", label: "Browse", icon: "browse" },
  { to: "/did-it", label: "Did it", icon: "done" },
  { to: "/search", label: "Search", icon: "search" },
];

function Tabs({ className }: { className: string }) {
  return (
    <nav aria-label="Main" className={`glass rounded-full p-1 ${className}`}>
      <ul className="flex">
        {TABS.map((t) => (
          <li key={t.to} className="flex-1">
            <NavLink to={t.to} end viewTransition prefetch="intent"
              className={({ isActive }) => `flex items-center justify-center rounded-full px-4 font-semibold transition-colors duration-300 max-md:min-h-13 max-md:flex-col max-md:gap-0.5 max-md:px-1 max-md:text-[0.6875rem] md:min-h-10 md:gap-2 md:text-[0.9375rem] ${isActive ? "bg-[color-mix(in_srgb,var(--ink)_12%,transparent)] text-brand-text" : "text-ink"}`}>
              <Icon name={t.icon} className="size-6 md:size-5" />
              {t.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Bar({ user }: { user: { name: string; email: string; image: string | null } }) {
  const navigate = useNavigate(), { id } = useParams(), { pathname } = useLocation();
  const inside = !!id || pathname.endsWith("/new");
  return (
    <header style={{ viewTransitionName: "bar" }} className={`pointer-events-none top-0 z-30 flex w-full items-center gap-2 px-5 pt-[max(0.9rem,env(safe-area-inset-top))] md:fixed md:px-8 ${pathname === "/" ? "fixed" : "absolute"} ${inside ? "max-md:hidden" : ""}`}>
      <div className="hidden flex-1 md:block">
        <Link to="/" className="pointer-events-auto inline-flex items-center gap-2.5 rounded-xl text-lg font-bold">
          <img src="/icon.png" alt="" width="36" height="36" className="size-9" />Someday
        </Link>
      </div>
      <Tabs className="pointer-events-auto max-md:hidden" />
      <div className="flex flex-1 justify-end gap-2 *:pointer-events-auto">
        <Link to="/film-night" aria-label="Film night" title="Film night" className="round glass"><Icon name="film" /></Link>
        <Menu label="Add" button={<Icon name="plus" />}>
          {CATEGORY_KEYS.map((k) => <Link key={k} to={`/${k}/new`} className="menu-row"><Icon name={k} />{CATEGORIES[k].label}</Link>)}
        </Menu>
        <Menu label="Account" button={user.image ? <img src={user.image} alt="" referrerPolicy="no-referrer" className="size-full object-cover" /> : <span className="font-semibold">{user.name.slice(0, 1)}</span>}>
          <p className="truncate px-3.5 pt-2 font-semibold">{user.name}</p>
          <p className="truncate px-3.5 pb-2 text-[0.8125rem] text-soft">{user.email}</p>
          <Link to="/credits" className="menu-row"><Icon name="image" />Picture credits</Link>
          <button type="button" className="menu-row" onClick={async () => { await authClient.signOut(); navigate("/login", { replace: true }); }}><Icon name="signout" />Sign out</button>
        </Menu>
      </div>
    </header>
  );
}

export default function AppLayout({ loaderData }: Route.ComponentProps) {
  const { pathname } = useLocation(), { id } = useParams(), nav = useNavigation();
  const alone = pathname === "/film-night";
  return (
    <div className={pathname === "/" ? "night" : undefined}>
      <a href="#page" className="btn btn-main fixed top-3 left-3 z-50 -translate-y-24 focus:translate-y-0">Skip to the page</a>
      {nav.state === "loading" && <div role="status" className="fixed inset-x-0 top-0 z-50 h-0.5 animate-pulse bg-brand"><span className="sr-only">Loading</span></div>}
      {!alone && <Bar user={loaderData.user} />}
      <div id="page" tabIndex={-1} className="outline-none"><Outlet /></div>
      {!alone && !id && !pathname.endsWith("/new") && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-5 pb-[max(1rem,env(safe-area-inset-bottom))] md:hidden">
          <Tabs className="pointer-events-auto w-full max-w-md" />
        </div>
      )}
    </div>
  );
}
