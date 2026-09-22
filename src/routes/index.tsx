import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { TicketCard } from "@/components/TicketCard";
import {
  Heart,
  Mic,
  Baby,
  GraduationCap,
  Users,
  BookOpen,
} from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch, formatEventDate } from "@/lib/api";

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


// Values must be real backend EventCategory values or the events page will
// filter on a category no event can have. Naming ceremonies, graduations and
// reunions have no dedicated backend category — organizers create them under
// "other", so those chips filter by "other".
const categories = [
  { label: "Weddings & Walimah", value: "wedding", icon: Heart },
  { label: "Conferences & Summits", value: "conference", icon: Mic },
  { label: "Naming Ceremonies", value: "other", icon: Baby },
  { label: "Graduations", value: "other", icon: GraduationCap },
  { label: "Religious Programs", value: "religious", icon: BookOpen },
  { label: "Reunions", value: "other", icon: Users },
  { label: "Exhibitions", value: "exhibition", icon: Users },
  { label: "Workshops", value: "workshop", icon: BookOpen },
];

function Home() {
  const [events, setEvents] = useState<any[]>([]);
  const [pastEvents, setPastEvents] = useState<any[]>([]);

  useEffect(() => {
    apiFetch<{ events: any[] }>("/api/events?limit=6&status=published")
      .then((res) => setEvents(res.events ?? []))
      .catch(() => {});

    apiFetch<{ events: any[] }>("/api/events?limit=3&timeframe=past")
      .then((res) => setPastEvents(res.events ?? []))
      .catch(() => {});
  }, []);  return (
    <div className="flex flex-col">
      {/* SECTION 1 — HERO */}
        <section className="bg-brand-blush">
          <div className="mx-auto w-full max-w-7xl px-6 py-16 md:py-24">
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
              one platform — with QR tickets, real-time check-in. No surprises.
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
                notchColor="bg-brand-blush"
              />
            </div>
            {/* Front card */}
            <div className="absolute right-0 top-0 w-[85%] rotate-[3deg] md:right-2">
              <TicketCard
                title="Lagos Tech Summit 2026"
                date="SUN · 20 SEP 2026 · 10:00 AM"
                city="Lagos"
                type="paid"
                price="₦15,000"
                notchColor="bg-brand-blush"
              />
            </div>
          </div>
        </div>
        </div>
      </section>

      {/* SECTION 2 — HOW IT WORKS */}
      <section id="how-it-works" className="scroll-mt-16 bg-navy-025">
        <div className="mx-auto w-full max-w-7xl px-6 py-16 md:py-24">
          <h2 className="mb-12 font-display text-3xl text-ink md:text-4xl">
            How it works
          </h2>
          <div className="grid gap-12 md:grid-cols-2 md:gap-16">
            <HowTrack
              accent="purple"
              header="For Paid Events"
              steps={[
                {
                  title: "Browse & Pick",
                  body: "Find conferences, exhibitions, and community events near you.",                },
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
      <section className="bg-paper">
        <div className="mx-auto w-full max-w-7xl px-6 py-16 md:py-24">
        <div className="mb-10 flex items-end justify-between gap-4">
          <h2 className="font-display text-3xl text-ink md:text-4xl">
            Happening Soon
          </h2>
          <Link
            to="/events"
            className="font-mono text-xs uppercase tracking-widest text-brand-purple hover:underline"
          >
            See all events →
          </Link>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
  {events.length > 0
    ? events.map((ev) => (
        <TicketCard
  key={ev._id}
  eventId={ev.slug ?? ev._id}
  title={ev.title}
  date={formatEventDate(ev.startDate)}
  city={ev.venue?.city ?? ""}
  image={ev.coverImage}
  type={ev.eventType === "invitation" ? "invitation" : "paid"}
  price={
    ev.eventType === "paid" && ev.tiers?.[0]?.price
      ? `₦${(ev.tiers[0].price / 100).toLocaleString()}`
      : undefined
  }
/>
      ))
    : // fallback skeleton while loading
      Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="h-80 animate-pulse rounded-2xl bg-border-warm"
        />
           ))}
          </div>
        </div>
      </section>

            {/* RECENT EVENTS — ended events stay visible to build trust */}
      {pastEvents.length > 0 && (
        <section className="bg-paper">
          <div className="mx-auto w-full max-w-7xl px-6 pb-16 md:pb-24">
            <h2 className="mb-10 font-display text-3xl text-ink md:text-4xl">
              Recent Events
            </h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {pastEvents.map((ev) => (
                <TicketCard
                  key={ev._id}
                  eventId={ev.slug ?? ev._id}
                  title={ev.title}
                  date={formatEventDate(ev.startDate)}
                  city={ev.venue?.city ?? ""}
                  image={ev.coverImage}
                  type={ev.eventType === "invitation" ? "invitation" : "paid"}
                  ended
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* SECTION 4 — BROWSE BY CATEGORY */}
      <section className="bg-blush-050">
        <div className="mx-auto w-full max-w-7xl px-6 py-16 md:py-24">
          <h2 className="mb-10 font-display text-3xl text-ink md:text-4xl">
            Find Your Kind of Event
          </h2>
          <div className="flex flex-wrap gap-3">
            {categories.map(({ label, value, icon: Icon }) => (
              <Link
                key={label}
                to="/events"
                search={{ category: value }}
                className="group inline-flex items-center gap-2 rounded-xl border border-border-warm bg-surface px-4 py-3 text-sm text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-purple hover:shadow-md"
              >
                <Icon className="h-4 w-4 text-muted-ink transition-colors group-hover:text-brand-purple" />
                <span>{label}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 5 — ORGANIZER CTA BAND */}
      <section className="bg-gradient-gold">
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
  accent: "purple" | "sage";
  steps: Array<{ title: string; body: string }>;
}) {
  const accentText = accent === "purple" ? "text-brand-purple" : "text-sage";
  const accentBg = accent === "purple" ? "bg-brand-purple" : "bg-sage";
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
