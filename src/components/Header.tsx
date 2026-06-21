import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Ticket } from "lucide-react";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-border-warm bg-paper/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2">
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

        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/login">Log In</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/register">Sign Up</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
