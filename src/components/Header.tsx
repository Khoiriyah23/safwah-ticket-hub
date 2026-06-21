import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Ticket, Menu, X } from "lucide-react";

export function Header() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border-warm bg-paper/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2" onClick={close}>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-paper">
            <Ticket className="h-4 w-4" />
          </span>
          <span className="font-display text-2xl font-semibold text-ink">
            Safwah
          </span>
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
          <Button asChild variant="ghost" size="sm">
            <Link to="/login">Log In</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/register">Sign Up</Link>
          </Button>
        </div>

        <button
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-ink/5 md:hidden"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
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
            <Link
              to="/my-tickets"
              onClick={close}
              className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-ink/5 hover:text-ink"
            >
              My Tickets
            </Link>
            <Link
              to="/organizer"
              onClick={close}
              className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-ink/5 hover:text-ink"
            >
              Become an Organizer
            </Link>
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-border-warm pt-3">
              <Button asChild variant="outline" size="sm">
                <Link to="/login" onClick={close}>Log In</Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/register" onClick={close}>Sign Up</Link>
              </Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
