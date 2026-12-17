import { createFileRoute, Outlet, Link, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  Users,
  Calendar,
  Building2,
  Menu,
  X,
  Ticket,
  Receipt,
  Gift,
  Sparkles,
} from "lucide-react";
import { useRouterState } from "@tanstack/react-router";
import { RequireAuth } from "@/components/RequireAuth";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  component: () => (
    <RequireAuth role={["admin"]}>
      <AdminLayout>
        <Outlet />
      </AdminLayout>
    </RequireAuth>
  ),
});

const navItems = [
  { to: "/admin" as const, label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/admin/users" as const, label: "Users", icon: Users },
  { to: "/admin/events" as const, label: "Events", icon: Calendar },
  { to: "/admin/organizers" as const, label: "Organizers", icon: Building2 },
  { to: "/admin/transactions" as const, label: "Transactions", icon: Receipt },
  { to: "/admin/guest-packages" as const, label: "Guest Packages", icon: Gift },
  { to: "/admin/free-tier" as const, label: "Free Tier", icon: Sparkles },
];

function AdminLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    setDrawerOpen(false);
    navigate({ to: "/" });
  }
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
              active ? "bg-white/8 text-white" : "text-white/62 hover:bg-white/8 hover:text-white",
            )}
          >
            {active && (
              <span className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r bg-purple-500" />
            )}
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="mx-auto w-full max-w-7xl bg-navy-025 md:px-6 md:py-6">
      {/* Mobile top bar */}
      <div className="flex items-center justify-between border-b border-border-warm bg-surface px-4 py-3 md:hidden">
        <button
          onClick={() => setDrawerOpen(true)}
          className="inline-flex items-center gap-2 text-sm font-medium text-ink"
        >
          <Menu className="h-5 w-5" /> Admin
        </button>
        <span className="rounded-full bg-ember/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-ember">
          Admin
        </span>
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <button className="absolute inset-0 bg-ink/40" onClick={() => setDrawerOpen(false)} />
          <div className="relative flex h-full w-64 flex-col justify-between bg-[linear-gradient(180deg,#151F61,#0B1145)] shadow-xl">
            <div>
              <div className="flex items-center justify-between px-5 pt-5 pb-4">
                <Link
                  to="/"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-2"
                >
                  <img src="/logo-dark.svg" alt="Safwah Ticketing" className="h-8 w-auto" />
                </Link>
                <button onClick={() => setDrawerOpen(false)}>
                  <X className="h-5 w-5 text-white/62" />
                </button>
              </div>
              <div className="mx-3 mb-3 border-b border-white/10 pb-3">
                <p className="truncate text-sm font-medium text-white">{user?.fullName}</p>
                <p className="truncate text-xs text-white/62">{user?.email}</p>
              </div>
              <NavList onNavigate={() => setDrawerOpen(false)} />
              <div className="mx-3 mt-3 flex flex-col gap-1 border-t border-white/10 pt-3">
                <Link
                  to="/events"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-white/62 hover:bg-white/8 hover:text-white"
                >
                  Browse Events
                </Link>
                <Link
                  to="/my-tickets"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-white/62 hover:bg-white/8 hover:text-white"
                >
                  My Tickets
                </Link>
                <Link
                  to="/account"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-white/62 hover:bg-white/8 hover:text-white"
                >
                  My Account
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-ember hover:bg-ember/10"
                >
                  Log Out
                </button>
              </div>
            </div>
            <div className="border-t border-white/10 px-5 py-4">
              <p className="text-sm font-semibold text-white">{user?.fullName}</p>
              <span className="mt-1 inline-block rounded-full bg-purple-500/20 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-purple-050">
                Admin
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-6">
        {/* Desktop sidebar */}
        <aside className="sticky top-20 hidden h-[calc(100vh-6rem)] w-60 shrink-0 flex-col justify-between overflow-y-auto rounded-2xl bg-[linear-gradient(180deg,#151F61,#0B1145)] md:flex">
          <div>
            <div className="px-5 pt-5 pb-4">
              <Link to="/" className="flex items-center gap-2">
                <img src="/logo-dark.svg" alt="Safwah Ticketing" className="h-8 w-auto" />
              </Link>
            </div>
            <NavList />
          </div>
          <div className="border-t border-white/10 px-5 py-4">
            <p className="text-sm font-semibold text-white">{user?.fullName}</p>
            <span className="mt-1 inline-block rounded-full bg-purple-500/20 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-purple-050">
              Admin
            </span>
          </div>
        </aside>

        <div className="min-w-0 flex-1 px-4 py-4 md:px-0 md:py-0">{children}</div>
      </div>
    </div>
  );
}
