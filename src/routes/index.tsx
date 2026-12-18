import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { TicketCard } from "@/components/TicketCard";
import { Heart, Mic, Baby, GraduationCap, Users, BookOpen, UtensilsCrossed } from "lucide-react";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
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
  { label: "Dining & Catering", value: "dining", icon: UtensilsCrossed },
];

/**
 * Only the fields the homepage actually reads. The API returns a great deal
 * more; typing the whole event here would duplicate the backend's model and
 * drift from it the first time that model changes.
 */
type HomepageEvent = {
  _id: string;
  slug?: string;
  title: string;
  coverImage?: string;
  startDate: string;
  eventType?: string;
  venue?: { city?: string };
  tiers?: { price: number }[];
};

function Home() {
  const [events, setEvents] = useState<HomepageEvent[]>([]);
  const [pastEvents, setPastEvents] = useState<HomepageEvent[]>([]);
  const prefersReducedMotion = useReducedMotion();
  const reduceMotion = prefersReducedMotion === true;

  useEffect(() => {
    apiFetch<{ events: HomepageEvent[] }>("/api/events?limit=6&status=published")
      .then((res) => setEvents(res.events ?? []))
      .catch(() => {});

    apiFetch<{ events: HomepageEvent[] }>("/api/events?limit=3&timeframe=past")
      .then((res) => setPastEvents(res.events ?? []))
      .catch(() => {});
  }, []);
  return (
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
              <motion.h1
                initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.58, delay: 0.08, ease: "easeOut" }}
                className="font-display text-5xl leading-[1.05] text-ink md:text-6xl lg:text-7xl"
              >
                Buy a ticket. Or get the invite.
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.58, delay: 0.16, ease: "easeOut" }}
                className="max-w-[480px] text-base text-muted-ink md:text-lg"
              >
                Safwah Ticketing brings paid events and private invitations onto one platform — with
                QR tickets, real-time check-in. No surprises.
              </motion.p>
              <div className="mt-2 flex flex-wrap gap-3">
                <motion.div
                  initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.58, delay: 0.24, ease: "easeOut" }}
                  whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.02 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                >
                  <Button asChild size="lg">
                    <Link to="/events">Browse Events</Link>
                  </Button>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.58, delay: 0.32, ease: "easeOut" }}
                  whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.02 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                >
                  <Button asChild size="lg" variant="outline">
                    <Link to="/organizer">List Your Event</Link>
                  </Button>
                </motion.div>
              </div>
            </div>

            {/* Right — a text-led event poster, so the hero never depends on photos */}
            <div
              aria-label="Concerts, weddings, conferences and celebrations in Lagos and Abuja"
              className="relative mx-auto flex min-h-[340px] w-full max-w-xl items-center justify-center overflow-hidden py-10 md:min-h-[480px]"
            >
              <div
                aria-hidden="true"
                className="absolute inset-x-2 top-[14%] border-t border-ink/15"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-2 bottom-[14%] border-t border-ink/15"
              />

              <div className="absolute inset-x-2 top-[5%] flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-ink/70 sm:text-xs">
                <motion.span
                  initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 8 }}
                  animate={{
                    opacity: 1,
                    y: reduceMotion ? 0 : [-2, 2],
                    rotate: reduceMotion ? 0 : [-0.4, 0.4],
                  }}
                  transition={{
                    opacity: { duration: 0.6, delay: 0.1, ease: "easeOut" },
                    y: reduceMotion
                      ? { duration: 0 }
                      : { duration: 8, ease: "easeInOut", repeat: Infinity, repeatType: "reverse" },
                    rotate: reduceMotion
                      ? { duration: 0 }
                      : { duration: 8, ease: "easeInOut", repeat: Infinity, repeatType: "reverse" },
                  }}
                >
                  Lagos
                </motion.span>
                <motion.span
                  aria-hidden="true"
                  initial={{ opacity: 0, x: reduceMotion ? 0 : -140 }}
                  animate={{
                    opacity: 1,
                    x: reduceMotion ? 0 : [-140, 140],
                  }}
                  transition={
                    reduceMotion
                      ? { duration: 0.6, delay: 0.2, ease: "easeOut" }
                      : {
                          opacity: { duration: 0.6, delay: 0.2, ease: "easeOut" },
                          x: {
                            duration: 9,
                            ease: "easeInOut",
                            repeat: Infinity,
                            repeatType: "reverse",
                          },
                        }
                  }
                  className="h-1.5 w-1.5 rounded-full bg-brand-purple"
                />
                <motion.span
                  initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
                  animate={{
                    opacity: 1,
                    y: reduceMotion ? 0 : [2, -2],
                    rotate: reduceMotion ? 0 : [0.4, -0.4],
                  }}
                  transition={{
                    opacity: { duration: 0.6, delay: 0.18, ease: "easeOut" },
                    y: reduceMotion
                      ? { duration: 0 }
                      : {
                          duration: 9.5,
                          ease: "easeInOut",
                          repeat: Infinity,
                          repeatType: "reverse",
                        },
                    rotate: reduceMotion
                      ? { duration: 0 }
                      : {
                          duration: 9.5,
                          ease: "easeInOut",
                          repeat: Infinity,
                          repeatType: "reverse",
                        },
                  }}
                >
                  Abuja
                </motion.span>
              </div>

              <motion.span
                initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 10 }}
                animate={{
                  opacity: 1,
                  y: prefersReducedMotion ? 0 : [-3, 3],
                  rotate: prefersReducedMotion ? 0 : [-1.2, 1.2],
                }}
                transition={
                  prefersReducedMotion
                    ? {
                        opacity: { duration: 0.6, delay: 0.24 },
                        y: { duration: 0 },
                        rotate: { duration: 0 },
                      }
                    : {
                        opacity: { duration: 0.6, delay: 0.24 },
                        y: {
                          duration: 8,
                          ease: "easeInOut",
                          repeat: Infinity,
                          repeatType: "reverse",
                        },
                        rotate: {
                          duration: 8,
                          ease: "easeInOut",
                          repeat: Infinity,
                          repeatType: "reverse",
                        },
                      }
                }
                className="absolute left-[3%] top-[23%] font-mono text-[10px] uppercase tracking-[0.13em] text-brand-purple sm:text-xs"
              >
                Concerts
              </motion.span>
              <motion.span
                initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 10 }}
                animate={{
                  opacity: 1,
                  y: prefersReducedMotion ? 0 : [3, -3],
                  rotate: prefersReducedMotion ? 0 : [1.2, -1.2],
                }}
                transition={
                  prefersReducedMotion
                    ? {
                        opacity: { duration: 0.6, delay: 0.3 },
                        y: { duration: 0 },
                        rotate: { duration: 0 },
                      }
                    : {
                        opacity: { duration: 0.6, delay: 0.3 },
                        y: {
                          duration: 9.5,
                          ease: "easeInOut",
                          repeat: Infinity,
                          repeatType: "reverse",
                        },
                        rotate: {
                          duration: 9.5,
                          ease: "easeInOut",
                          repeat: Infinity,
                          repeatType: "reverse",
                        },
                      }
                }
                className="absolute right-[2%] top-[27%] font-mono text-[10px] uppercase tracking-[0.13em] text-ink sm:text-xs"
              >
                Walimah
              </motion.span>

              <motion.div
                initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.22, ease: "easeOut" }}
                className="relative z-10 text-center"
              >
                <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.22em] text-muted-ink sm:text-xs">
                  Find your people
                </p>
                <p className="font-display text-6xl font-bold leading-[0.88] text-ink sm:text-7xl md:text-8xl">
                  GATHER
                </p>
                <p className="mt-3 font-display text-2xl font-medium text-brand-purple sm:text-3xl">
                  happens here.
                </p>
              </motion.div>

              <motion.span
                initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 10 }}
                animate={{
                  opacity: 1,
                  y: prefersReducedMotion ? 0 : [-3, 3],
                  rotate: prefersReducedMotion ? 0 : [-1, 1],
                }}
                transition={
                  prefersReducedMotion
                    ? {
                        opacity: { duration: 0.6, delay: 0.36 },
                        y: { duration: 0 },
                        rotate: { duration: 0 },
                      }
                    : {
                        opacity: { duration: 0.6, delay: 0.36 },
                        y: {
                          duration: 7,
                          ease: "easeInOut",
                          repeat: Infinity,
                          repeatType: "reverse",
                        },
                        rotate: {
                          duration: 7,
                          ease: "easeInOut",
                          repeat: Infinity,
                          repeatType: "reverse",
                        },
                      }
                }
                className="absolute bottom-[24%] left-[2%] font-mono text-[10px] uppercase tracking-[0.13em] text-ink sm:text-xs"
              >
                Conferences
              </motion.span>
              <motion.span
                initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 10 }}
                animate={{
                  opacity: 1,
                  y: prefersReducedMotion ? 0 : [3, -3],
                  rotate: prefersReducedMotion ? 0 : [1, -1],
                }}
                transition={
                  prefersReducedMotion
                    ? {
                        opacity: { duration: 0.6, delay: 0.42 },
                        y: { duration: 0 },
                        rotate: { duration: 0 },
                      }
                    : {
                        opacity: { duration: 0.6, delay: 0.42 },
                        y: {
                          duration: 10,
                          ease: "easeInOut",
                          repeat: Infinity,
                          repeatType: "reverse",
                        },
                        rotate: {
                          duration: 10,
                          ease: "easeInOut",
                          repeat: Infinity,
                          repeatType: "reverse",
                        },
                      }
                }
                className="absolute bottom-[20%] right-[2%] font-mono text-[10px] uppercase tracking-[0.13em] text-brand-purple sm:text-xs"
              >
                Celebrations
              </motion.span>

              <motion.p
                initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.35, ease: "easeOut" }}
                className="absolute bottom-[4%] font-mono text-[9px] uppercase tracking-[0.2em] text-muted-ink sm:text-[10px]"
              >
                Paid tickets · Private invitations
              </motion.p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2 — HOW IT WORKS */}
      <motion.section
        id="how-it-works"
        initial={{ opacity: 0, y: reduceMotion ? 0 : 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.18 }}
        transition={{ duration: 0.62, ease: "easeOut" }}
        className="scroll-mt-16 bg-navy-025"
      >
        <div className="mx-auto w-full max-w-7xl px-6 py-16 md:py-24">
          <h2 className="mb-12 font-display text-3xl text-ink md:text-4xl">How it works</h2>
          <div className="grid gap-12 md:grid-cols-2 md:gap-16">
            <HowTrack
              accent="purple"
              header="For Paid Events"
              steps={[
                {
                  title: "Browse & Pick",
                  body: "Find conferences, exhibitions, and community events near you.",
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
      </motion.section>

      {/* SECTION 3 — HAPPENING SOON */}
      <motion.section
        initial={{ opacity: 0, y: reduceMotion ? 0 : 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.18 }}
        transition={{ duration: 0.62, ease: "easeOut" }}
        className="bg-paper"
      >
        <div className="mx-auto w-full max-w-7xl px-6 py-16 md:py-24">
          <div className="mb-10 flex items-end justify-between gap-4">
            <h2 className="font-display text-3xl text-ink md:text-4xl">Happening Soon</h2>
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
                  <div key={i} className="h-80 animate-pulse rounded-2xl bg-border-warm" />
                ))}
          </div>
        </div>
      </motion.section>

      {/* RECENT EVENTS — ended events stay visible to build trust */}
      {pastEvents.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: reduceMotion ? 0 : 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.18 }}
          transition={{ duration: 0.62, ease: "easeOut" }}
          className="bg-paper"
        >
          <div className="mx-auto w-full max-w-7xl px-6 pb-16 md:pb-24">
            <h2 className="mb-10 font-display text-3xl text-ink md:text-4xl">Recent Events</h2>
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
        </motion.section>
      )}

      {/* SECTION 4 — BROWSE BY CATEGORY */}
      <motion.section
        initial={{ opacity: 0, y: reduceMotion ? 0 : 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.18 }}
        transition={{ duration: 0.62, ease: "easeOut" }}
        className="bg-blush-050"
      >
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
      </motion.section>

      {/* SECTION 5 — ORGANIZER CTA BAND */}
      <motion.section
        initial={{ opacity: 0, y: reduceMotion ? 0 : 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.18 }}
        transition={{ duration: 0.62, ease: "easeOut" }}
        className="bg-gradient-gold"
      >
        <div className="mx-auto w-full max-w-4xl px-6 py-20 text-center md:py-24">
          <h2 className="font-display text-3xl leading-tight text-paper md:text-5xl">
            Selling tickets shouldn't cost you a fortune.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-base text-paper/70 md:text-lg">
            Flat ₦150 platform fee per paid ticket. You keep the rest. No percentage cuts, no
            surprises.
          </p>
          <div className="mt-8">
            <Button asChild size="lg">
              <Link to="/organizer">Become an Organizer</Link>
            </Button>
          </div>
        </div>
      </motion.section>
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
