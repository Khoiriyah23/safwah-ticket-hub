import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { TicketCard } from "@/components/TicketCard";
import {
  Heart,
  Music,
  Mic,
  Baby,
  GraduationCap,
  PartyPopper,
  Users,
  BookOpen,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Safwah Ticketing — Buy a ticket. Or get the invite." },
      {
        name: "description",
        content:
          "Nigeria's home for paid events and private invitations. QR tickets, real-time check-in, flat ₦150 fee.",
      },
    ],
  }),
  component: Home,
});

const featured: Array<React.ComponentProps<typeof TicketCard>> = [
  {
    title: "Davido Live in Lagos",
    date: "SAT · 15 MAR 2026 · 8:00 PM",
    city: "Lagos",
    type: "paid",
    price: "₦25,000",
  },
  {
    title: "Amaka & Tunde's Walimah",
    date: "SUN · 22 MAR 2026 · 2:00 PM",
    city: "Abuja",
    type: "invitation",
  },
  {
    title: "Lagos Tech Summit '26",
    date: "FRI · 10 APR 2026 · 9:00 AM",
    city: "Lagos",
    type: "paid",
    price: "₦15,000",
  },
  {
    title: "Zainab's Naming Ceremony",
    date: "SAT · 18 APR 2026 · 11:00 AM",
    city: "Ibadan",
    type: "invitation",
  },
  {
    title: "Basketmouth Live Stand-Up",
    date: "SAT · 25 APR 2026 · 7:30 PM",
    city: "Port Harcourt",
    type: "paid",
    price: "₦10,000",
  },
  {
    title: "Class of 2020 Reunion",
    date: "FRI · 01 MAY 2026 · 6:00 PM",
    city: "Abuja",
    type: "invitation",
  },
];

const categories = [
  { label: "Weddings & Walimah", icon: Heart },
  { label: "Concerts & Shows", icon: Music },
  { label: "Conferences & Summits", icon: Mic },
  { label: "Naming Ceremonies", icon: Baby },
  { label: "Graduations", icon: GraduationCap },
  { label: "Comedy & Nightlife", icon: PartyPopper },
  { label: "Reunions", icon: Users },
  { label: "Religious Programs", icon: BookOpen },
];

function Home() {
  return (
    <div className="flex flex-col">
      {/* SECTION 1 — HERO */}
      <section className="mx-auto w-full max-w-7xl px-6 py-16 md:py-24">
        <div className="grid items-center gap-12 md:grid-cols-2 md:gap-16">
          {/* Left */}
          <div className="flex flex-col gap-6">
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-sage">
              PAID EVENTS · INVITATIONS
            </span>
            <h1 className="font-display text-5xl leading-[1.05] text-ink md:text-6xl lg:text-7xl">
              Buy a ticket. Or get the invite.
            </h1>
            <p className="max-w-[480px] text-base text-muted-ink md:text-lg">
              Safwah Ticketing brings paid events and private invitations onto
              one platform — with QR tickets, real-time check-in, and a flat
              ₦150 fee. No surprises.
            </p>
            <div className="mt-2 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/events">Browse Events</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/organizer">List Your Event</Link>
              </Button>
            </div>
          </div>

          {/* Right — layered ticket stack */}
          <div className="relative mx-auto h-[460px] w-full max-w-md md:h-[520px]">
            {/* Back card */}
            <div className="absolute left-0 top-6 w-[85%] rotate-[-6deg] md:left-2">
              <TicketCard
                title="Amaka & Tunde's Walimah"
                date="SUN · 22 MAR 2026 · 2:00 PM"
                city="Abuja"
                type="invitation"
              />
            </div>
            {/* Front card */}
            <div className="absolute right-0 top-0 w-[85%] rotate-[3deg] md:right-2">
              <TicketCard
                title="Davido Live in Lagos"
                date="SAT · 15 MAR 2026 · 8:00 PM"
                city="Lagos"
                type="paid"
                price="₦25,000"
              />
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2 — HOW IT WORKS */}
      <section className="border-y border-border-warm bg-surface">
        <div className="mx-auto w-full max-w-7xl px-6 py-16 md:py-20">
          <h2 className="mb-12 font-display text-3xl text-ink md:text-4xl">
            How it works
          </h2>
          <div className="grid gap-12 md:grid-cols-2 md:gap-16">
            <HowTrack
              accent="ember"
              header="For Paid Events"
              steps={[
                {
                  title: "Browse & Pick",
                  body: "Find concerts, shows, and conferences near you.",
                },
                {
                  title: "Pay Securely",
                  body: "Card or bank transfer via Paystack, fee shown upfront.",
                },
                {
                  title: "Get Your QR Ticket",
                  body: "Sent to your email, scan in at the gate.",
                },
              ]}
            />
            <HowTrack
              accent="sage"
              header="For Invitations"
              steps={[
                {
                  title: "Get the Link",
                  body: "Receive an invite link from the organizer.",
                },
                {
                  title: "Claim Your RSVP",
                  body: "Free, just need a Safwah account.",
                },
                {
                  title: "Get Your QR Pass",
                  body: "Show up and scan in, no printing needed.",
                },
              ]}
            />
          </div>
        </div>
      </section>

      {/* SECTION 3 — HAPPENING SOON */}
      <section className="mx-auto w-full max-w-7xl px-6 py-16 md:py-20">
        <div className="mb-10 flex items-end justify-between gap-4">
          <h2 className="font-display text-3xl text-ink md:text-4xl">
            Happening Soon
          </h2>
          <Link
            to="/events"
            className="font-mono text-xs uppercase tracking-widest text-ember hover:underline"
          >
            See all events →
          </Link>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((t) => (
            <TicketCard
              key={t.title}
              {...t}
              eventId={t.type === "paid" ? "paid-sample" : "invite-sample"}
            />
          ))}

        </div>
      </section>

      {/* SECTION 4 — BROWSE BY CATEGORY */}
      <section className="border-t border-border-warm bg-surface">
        <div className="mx-auto w-full max-w-7xl px-6 py-16 md:py-20">
          <h2 className="mb-10 font-display text-3xl text-ink md:text-4xl">
            Find Your Kind of Event
          </h2>
          <div className="flex flex-wrap gap-3">
            {categories.map(({ label, icon: Icon }) => (
              <Link
                key={label}
                to="/events"
                className="group inline-flex items-center gap-2 rounded-xl border border-border-warm bg-surface px-4 py-3 text-sm text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:border-ember hover:shadow-md"
              >
                <Icon className="h-4 w-4 text-muted-ink transition-colors group-hover:text-ember" />
                <span>{label}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 5 — ORGANIZER CTA BAND */}
      <section className="bg-ink">
        <div className="mx-auto w-full max-w-4xl px-6 py-20 text-center md:py-24">
          <h2 className="font-display text-3xl leading-tight text-paper md:text-5xl">
            Selling tickets shouldn't cost you a fortune.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-base text-paper/70 md:text-lg">
            Flat ₦150 platform fee per paid ticket. You keep the rest. No
            percentage cuts, no surprises.
          </p>
          <div className="mt-8">
            <Button asChild size="lg">
              <Link to="/organizer">Become an Organizer</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

function HowTrack({
  header,
  accent,
  steps,
}: {
  header: string;
  accent: "ember" | "sage";
  steps: Array<{ title: string; body: string }>;
}) {
  const accentText = accent === "ember" ? "text-ember" : "text-sage";
  const accentBg = accent === "ember" ? "bg-ember" : "bg-sage";
  return (
    <div>
      <h3 className={`mb-8 font-display text-2xl ${accentText}`}>{header}</h3>
      <ol className="flex flex-col gap-6">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-4">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${accentBg} font-mono text-sm font-bold text-white`}
            >
              {i + 1}
            </span>
            <div className="pt-1">
              <p className="font-display text-lg text-ink">{s.title}</p>
              <p className="mt-1 text-sm text-muted-ink">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
