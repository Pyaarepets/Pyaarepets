import type { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon, type IconName } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { CountBadge } from "@/components/ui";
import { isBusinessView } from "@/lib/account";
import { cx } from "@/lib/cx";

/** `also`: other paths that belong to the tab (the Inbox covers chats and enquiries). */
type NavItem = { to: string; label: string; icon: IconName; end?: boolean; also?: string[] };

const PARENT_NAV: NavItem[] = [
  { to: "/home", label: "Home", icon: "home" },
  { to: "/pets", label: "Pets", icon: "paw" },
  { to: "/care", label: "Find care", icon: "search" },
  { to: "/chats", label: "Inbox", icon: "chat", also: ["/enquiries"] },
  { to: "/account", label: "Account", icon: "user" },
];

const BUSINESS_NAV: NavItem[] = [
  { to: "/business", label: "Dashboard", icon: "store", end: true },
  { to: "/chats", label: "Inbox", icon: "chat", also: ["/business/enquiries"] },
  { to: "/business/reports", label: "Reports", icon: "chart" },
  { to: "/account", label: "Account", icon: "user" },
];



/** Signed-in layout: side rail on desktop, bottom tabs on phones. Businesses get their own tabs. `badges`: counts by tab path. */
export function AppShell({
  account,
  badges = {},
  children,
}: {
  account: { is_pet_parent: boolean; is_provider: boolean };
  badges?: Record<string, number>;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  const nav = isBusinessView(account, pathname) ? BUSINESS_NAV : PARENT_NAV;
  // A conversation fills the screen on phones, like other chat apps: no bottom tabs.
  const fullScreen = /^\/chats\/./.test(pathname);
  const isActive = (item: NavItem) =>
    [item.to, ...(item.also ?? [])].some((path) => pathname === path || (!item.end && pathname.startsWith(`${path}/`)));
  const link = (item: NavItem, compact: boolean) => (
    <Link
      key={item.to}
      to={item.to}
      aria-current={isActive(item) ? "page" : undefined}
      className={
        compact
          ? cx("flex flex-1 flex-col items-center gap-1 pb-1.5 pt-2 text-xs font-semibold transition", isActive(item) ? "text-brand-text" : "text-ink/70 hover:text-ink")
          : cx("flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold transition", isActive(item) ? "bg-brand-tint text-brand-text" : "text-ink-muted hover:text-ink")
      }
    >
      <span className={cx("relative", compact && "grid h-8 w-14 place-items-center rounded-full transition", compact && isActive(item) && "bg-brand-tint")}>
        <Icon name={item.icon} className={compact ? "h-6 w-6" : "h-5 w-5"} />
        {compact && (
          <span className="absolute -top-1 right-1.5">
            <CountBadge count={badges[item.to] ?? 0} label="unread" />
          </span>
        )}
      </span>
      {item.label}
      {!compact && (
        <span className="ml-auto">
          <CountBadge count={badges[item.to] ?? 0} label="unread" />
        </span>
      )}
    </Link>
  );

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[232px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r border-line bg-card px-4 py-6 md:flex">
        <Logo />
        <nav aria-label="Main" className="flex flex-col gap-1">
          {nav.map((item) => link(item, false))}
        </nav>
      </aside>
      <div className={fullScreen ? undefined : "pb-24 md:pb-10"}>{children}</div>
      {!fullScreen && (
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-card/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        >
          {nav.map((item) => link(item, true))}
        </nav>
      )}
    </div>
  );
}

/** Page title bar: optional back link (the previous page; `back` when the page was opened directly), title, subtitle and an action on the right; `band` = the tinted header of the main tabs. */
export function TopBar({
  title,
  subtitle,
  back,
  action,
  band,
  eyebrow,
}: {
  title: string;
  eyebrow?: string;
  subtitle?: ReactNode;
  back?: string;
  action?: ReactNode;
  band?: boolean;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <header
      className={
        band ? "bg-gradient-to-b from-brand-tint via-brand-tint/60 to-page" : undefined
      }
    >
      <div
        className={cx(
          "mx-auto flex max-w-4xl items-start gap-3 px-4 pt-6 sm:px-6",
          band ? "pb-4" : "pb-2",
        )}
      >
        {back && (
          <Link
            to={back}
            onClick={(e) => {
              // Opened from inside the app: return to that page, like the browser's Back button.
              if (location.key !== "default") {
                e.preventDefault();
                navigate(-1);
              }
            }}
            aria-label="Back"
            className="-ml-2 mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-sunken"
          >
            <Icon name="back" />
          </Link>
        )}
        <div className="min-w-0 flex-1">
          {eyebrow && (
            <p className="text-xs font-bold uppercase tracking-wider text-brand-text">{eyebrow}</p>
          )}
          <h1 className="break-words text-2xl font-bold tracking-tight text-ink">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 text-sm text-ink-muted">
              {subtitle}
            </p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </header>
  );
}

/** Page body with the shared max width and spacing. */
export function PageBody({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <main
      className={cx("mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6", className)}
    >
      {children}
    </main>
  );
}

/** A page that could not load: its title, a way back and the error. */
export function PageError({ title, back, error }: { title: string; back?: string; error: unknown }) {
  return (
    <>
      <TopBar title={title} back={back} />
      <PageBody>
        <ErrorAlert error={error} />
      </PageBody>
    </>
  );
}
