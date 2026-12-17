import { useEffect, useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Menu, X } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth";
import { apiFetch } from "@/lib/api";

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase() || "U";
}

export function Header() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const inDashboard = pathname.startsWith("/organizer") || pathname.startsWith("/admin");

  // Scan Tickets menu item: always for scanner accounts, and for anyone
  // (buyer, organizer) who is currently assigned to scan an active event.
  const [hasScanning, setHasScanning] = useState(false);
  const userEmail = user?.email;
  const userRole = user?.role;
  useEffect(() => {
    if (!isAuthenticated || !userEmail) {
      setHasScanning(false);
      return;
    }
    if (userRole === "scanner") {
      setHasScanning(true);
      return;
    }
    let cancelled = false;
    apiFetch<{ events?: unknown[] }>("/api/organizers/scanning/events")
      .then((res) => {
        if (!cancelled) setHasScanning((res.events ?? []).length > 0);
      })
      .catch(() => {
        if (!cancelled) setHasScanning(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, userEmail, userRole]);

  function handleLogout() {
    logout();
    close();
    navigate({ to: "/" });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border-warm bg-paper/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center" onClick={close}>
          <img src="/logo.svg" alt="Safwah Ticketing" className="h-8 w-auto" />
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          <Link
            to="/events"
            className="text-sm font-medium text-charcoal hover:text-ink"
            activeProps={{ className: "text-ink" }}
          >
            Browse Events
          </Link>
          <Link
            to="/"
            hash="how-it-works"
            className="text-sm font-medium text-charcoal hover:text-ink"
          >
            How it Works
          </Link>
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {isAuthenticated && user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Account menu"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-ink text-paper font-sans text-xs font-semibold hover:opacity-90"
                >
                  {initialsOf(user.fullName)}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <div className="px-2 py-1.5">
                  <p className="truncate text-sm font-medium text-ink">{user.fullName}</p>
                  <p className="truncate text-xs text-muted-ink">{user.email}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/my-tickets">My Tickets</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/my-orders">My Orders</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/account">My Account</Link>
                </DropdownMenuItem>
                {hasScanning && (
                  <DropdownMenuItem asChild>
                    <Link to="/scanner">Scan Tickets</Link>
                  </DropdownMenuItem>
                )}
                {user.role === "organizer" && (
                  <DropdownMenuItem asChild>
                    <Link to="/organizer">My Events</Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-ember focus:text-ember">
                  Log Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link to="/login">Log In</Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/register">Sign Up</Link>
              </Button>
            </>
          )}
        </div>

        {!inDashboard && (
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-ink/5 md:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        )}
      </div>

      {open && !inDashboard && (
        <div className="border-t border-border-warm bg-paper md:hidden">
          <nav className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-4 sm:px-6">
            <Link
              to="/events"
              onClick={close}
              className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-ink/5 hover:text-ink"
            >
              Browse Events
            </Link>
            <Link
              to="/"
              hash="how-it-works"
              onClick={close}
              className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-ink/5 hover:text-ink"
            >
              How it Works
            </Link>
            {isAuthenticated && user ? (
              <>
                <div className="mb-1 border-b border-border-warm px-3 pb-3">
                  <p className="truncate text-sm font-medium text-ink">{user.fullName}</p>
                  <p className="truncate text-xs text-muted-ink">{user.email}</p>
                </div>
                <Link
                  to="/my-tickets"
                  onClick={close}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-ink/5 hover:text-ink"
                >
                  My Tickets
                </Link>
                <Link
                  to="/my-orders"
                  onClick={close}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-ink/5 hover:text-ink"
                >
                  My Orders
                </Link>
                <Link
                  to="/account"
                  onClick={close}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-ink/5 hover:text-ink"
                >
                  My Account
                </Link>
                {hasScanning && (
                  <Link
                    to="/scanner"
                    onClick={close}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-ink/5 hover:text-ink"
                  >
                    Scan Tickets
                  </Link>
                )}
                {user.role === "organizer" && (
                  <Link
                    to="/organizer"
                    onClick={close}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-ink/5 hover:text-ink"
                  >
                    My Events
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg px-3 py-2 text-left text-sm font-medium text-ember hover:bg-ember/5"
                >
                  Log Out
                </button>
              </>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-border-warm pt-3">
                <Button asChild variant="outline" size="sm">
                  <Link to="/login" onClick={close}>
                    Log In
                  </Link>
                </Button>
                <Button asChild size="sm">
                  <Link to="/register" onClick={close}>
                    Sign Up
                  </Link>
                </Button>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
