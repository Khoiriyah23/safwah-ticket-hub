import { useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { LayoutGrid, Plus, Settings, Menu, X, Ticket } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/organizer" as const, label: "My Events", icon: LayoutGrid, exact: true },
  { to: "/organizer/create" as const, label: "Create Event", icon: Plus },
  { to: "/organizer/settings" as const, label: "Settings", icon: Settings },
];

export function OrganizerLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const isActive = (to: string, exact?: boolean) =>
    exact ? pathname === to : pathname === to || pathname.startsWith(to + "/");

  const NavList = ({ onNavigate }: { onNavigate?: () => void }) => (
    <nav className="flex flex-col gap-1 px-3">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.to, item.exact);
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={cn(
              "relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-ink/5 text-ink"
                : "text-charcoal hover:bg-ink/5 hover:text-ink",
            )}
          >
            {active && (
              <span
                aria-hidden
                className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r bg-ember"
              />
            )}
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  const OrganizerFoot = () => (
    <div className="border-t border-border-warm px-5 py-4">
      <p className="truncate font-sans text-sm font-semibold text-ink">
        {user?.fullName ?? "Organizer"}
      </p>
      <span className="mt-1 inline-block rounded-full bg-ember/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-ember">
        Organizer
      </span>
    </div>
  );

  return (
    <div className="mx-auto flex w-full max-w-7xl gap-6 px-0 md:px-6 md:py-6">
      {/* Desktop sidebar */}
      <aside className="sticky top-20 hidden h-[calc(100vh-6rem)] w-60 shrink-0 flex-col justify-between overflow-y-auto rounded-2xl border border-border-warm bg-surface md:flex">
        <div>
          <div className="px-5 pt-5 pb-4">
            <Link to="/" className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-paper">
                <Ticket className="h-4 w-4" />
              </span>
              <span className="font-display text-xl font-semibold text-ink">Safwah</span>
            </Link>
          </div>
          <NavList />
        </div>
        <OrganizerFoot />
      </aside>

      {/* Mobile top bar */}
      <div className="w-full md:hidden">
        <div className="flex items-center justify-between border-b border-border-warm bg-surface px-4 py-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-ink hover:bg-ink/5"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" /> Organizer
          </button>
          {user && (
            <span className="rounded-full bg-ember/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-ember">
              Organizer
            </span>
          )}
        </div>

        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex">
            <button
              aria-label="Close menu"
              className="absolute inset-0 bg-ink/40"
              onClick={() => setDrawerOpen(false)}
            />
            <div className="relative flex h-full w-64 flex-col justify-between bg-surface shadow-xl">
              <div>
                <div className="flex items-center justify-between px-5 pt-5 pb-4">
                  <Link
                    to="/"
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center gap-2"
                  >
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-paper">
                      <Ticket className="h-4 w-4" />
                    </span>
                    <span className="font-display text-xl font-semibold text-ink">
                      Safwah
                    </span>
                  </Link>
                  <button
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Close menu"
                    className="text-muted-ink hover:text-ink"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <NavList onNavigate={() => setDrawerOpen(false)} />
              </div>
              <OrganizerFoot />
            </div>
          </div>
        )}

        <div className="px-4 py-4">{children}</div>
      </div>

      {/* Desktop content */}
      <div className="hidden min-w-0 flex-1 md:block">{children}</div>
    </div>
  );
}
