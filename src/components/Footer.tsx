import { Link } from "@tanstack/react-router";
import { Mail, Instagram, Twitter, Linkedin } from "lucide-react";
export function Footer() {
  return (
    <footer className="mt-auto bg-brand-navy text-paper">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 md:grid-cols-3">
          <div>
            <div className="flex items-center">
              <img src="/logo-dark.svg" alt="Safwah Ticketing" className="h-8 w-auto" />
            </div>
            <p className="mt-4 max-w-xs text-sm text-paper/70">
              Nigeria's home for concerts, conferences, weddings and walimah — one platform for paid
              tickets and invitation-only events.
            </p>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-paper">
              Quick Links
            </h4>
            <ul className="mt-4 space-y-3 text-sm text-paper/70">
              <li>
                <Link to="/events" className="hover:text-paper">
                  Browse Events
                </Link>
              </li>
              <li>
                <Link to="/" hash="how-it-works" className="hover:text-paper">
                  How it Works
                </Link>
              </li>
              <li>
                <Link to="/organizer" className="hover:text-paper">
                  Become an Organizer
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-paper">
              Contact
            </h4>

            <p className="mt-4 font-mono text-xs text-paper/70">admin@safwahtickets.com</p>

            <div className="mt-4 flex items-center gap-3">
              <a
                href="mailto:admin@safwahtickets.com"
                aria-label="Email"
                className="rounded-md p-2 text-paper/70 hover:bg-paper/10 hover:text-paper"
              >
                <Mail className="h-4 w-4" />
              </a>

              <a
                href="https://www.instagram.com/safwahtickets?stkn=MThrazNjYWx3N25haQ=="
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="rounded-md p-2 text-paper/70 hover:bg-paper/10 hover:text-paper"
              >
                <Instagram className="h-4 w-4" />
              </a>

              <a
                href="https://x.com/safwahticketing"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Twitter"
                className="rounded-md p-2 text-paper/70 hover:bg-paper/10 hover:text-paper"
              >
                <Twitter className="h-4 w-4" />
              </a>

              <a
                href="https://www.linkedin.com/in/safwah-tickets-a59987435/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className="rounded-md p-2 text-paper/70 hover:bg-paper/10 hover:text-paper"
              >
                <Linkedin className="h-4 w-4" />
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
