import { Link } from "@tanstack/react-router";
import { Ticket, Mail, Instagram, Twitter } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-24 bg-ink text-paper">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-paper text-ink">
                <Ticket className="h-4 w-4" />
              </span>
              <span className="font-display text-2xl font-semibold">Safwah</span>
            </div>
            <p className="mt-4 max-w-xs text-sm text-paper/70">
              Nigeria's home for concerts, conferences, weddings and walimah —
              one platform for paid tickets and invitation-only events.
            </p>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-paper">
              Quick Links
            </h4>
            <ul className="mt-4 space-y-3 text-sm text-paper/70">
              <li><Link to="/events" className="hover:text-paper">Browse Events</Link></li>
              <li><Link to="/" hash="how-it-works" className="hover:text-paper">How it Works</Link></li>
              <li><Link to="/organizer" className="hover:text-paper">Become an Organizer</Link></li>
              <li><Link to="/design-system" className="hover:text-paper text-paper/50 italic">Design System (temp)</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-paper">
              Contact
            </h4>
            <p className="mt-4 font-mono text-xs text-paper/70">hello@safwah.ng</p>
            <div className="mt-4 flex items-center gap-3">
              <a href="#" aria-label="Email" className="rounded-md p-2 text-paper/70 hover:bg-paper/10 hover:text-paper">
                <Mail className="h-4 w-4" />
              </a>
              <a href="#" aria-label="Instagram" className="rounded-md p-2 text-paper/70 hover:bg-paper/10 hover:text-paper">
                <Instagram className="h-4 w-4" />
              </a>
              <a href="#" aria-label="Twitter" className="rounded-md p-2 text-paper/70 hover:bg-paper/10 hover:text-paper">
                <Twitter className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 border-t border-paper/10 pt-6 font-mono text-xs text-paper/50">
          © {new Date().getFullYear()} Safwah Ticketing · Lagos, Nigeria
        </div>
      </div>
    </footer>
  );
}
