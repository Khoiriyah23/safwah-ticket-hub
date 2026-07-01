import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Calendar,
  MapPin,
  Tag,
  User,
  Minus,
  Plus,
  Lock,
  Mail,
  CheckCircle2,
  MapPinned,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/events/$id")({
  head: () => ({ meta: [{ title: "Event · Safwah" }] }),
  component: EventDetail,
});

type Tier = {
  id: string;
  name: string;
  description: string;
  price: number;
  soldOut?: boolean;
};

type PaidEvent = {
  type: "paid";
  id: string;
  title: string;
  date: string;
  venue: string;
  city: string;
  address: string;
  category: string;
  organizer: string;
  description: string[];
  tiers: Tier[];
};

type InvitationEvent = {
  type: "invitation";
  id: string;
  title: string;
  date: string;
  venue: string;
  city: string;
  address: string;
  category: string;
  organizer: string;
  description: string[];
  capacity: { claimed: number; total: number };
};

type EventData = PaidEvent | InvitationEvent;

const LOREM = [
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
  "Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.",
  "Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis.",
];

const PAID_SAMPLE: PaidEvent = {
  type: "paid",
  id: "paid-sample",
  title: "Davido Live in Lagos",
  date: "SAT · 14 JUN 2026 · 8:00 PM",
  venue: "Tafawa Balewa Square",
  city: "Lagos Island, Lagos",
  address: "Tafawa Balewa Square, Lagos Island, Lagos, Nigeria",
  category: "Concerts & Shows",
  organizer: "Buckwyld Media",
  description: LOREM,
  tiers: [
    { id: "regular", name: "Regular", description: "General admission", price: 15000 },
    { id: "vip", name: "VIP", description: "Premium seating + welcome drink", price: 35000 },
    { id: "vvip", name: "VVIP", description: "Front row + backstage access", price: 75000, soldOut: true },
  ],
};

const INVITE_SAMPLE: InvitationEvent = {
  type: "invitation",
  id: "invite-sample",
  title: "Walimah of Aisha & Yusuf",
  date: "SUN · 22 JUN 2026 · 2:00 PM",
  venue: "Civic Centre",
  city: "Victoria Island, Lagos",
  address: "Civic Centre, Ozumba Mbadiwe Avenue, Victoria Island, Lagos",
  category: "Weddings & Walimah",
  organizer: "Bello Family",
  description: LOREM,
  capacity: { claimed: 87, total: 150 },
};

const EVENTS: Record<string, EventData> = {
  "paid-sample": PAID_SAMPLE,
  "invite-sample": INVITE_SAMPLE,
};

const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;

function EventDetail() {
  const { id } = Route.useParams();
  const event = EVENTS[id] ?? PAID_SAMPLE;
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const isPaid = event.type === "paid";
  const redirectPath = `/events/${event.id}`;

  const onCheckout = () => {
    if (!isAuthenticated) {
      navigate({ to: "/login", search: { redirect: redirectPath } as never });
      return;
    }
    toast.success("Checkout coming soon — your tickets are reserved.");
  };

  const onClaimRsvp = () => {
    if (!isAuthenticated) {
      navigate({ to: "/login", search: { redirect: redirectPath } as never });
      return;
    }
    toast.success("RSVP coming soon.");
  };

  const selections = useMemo(() => {
    if (event.type !== "paid") return [];
    return event.tiers
      .map((t) => ({ tier: t, qty: quantities[t.id] ?? 0 }))
      .filter((s) => s.qty > 0);
  }, [event, quantities]);

  const subtotal = selections.reduce((sum, s) => sum + s.tier.price * s.qty, 0);
  const totalQty = selections.reduce((sum, s) => sum + s.qty, 0);
  const platformFee = totalQty * 150;
  const paystackFee = subtotal > 0 ? Math.round((subtotal + platformFee) * 0.015) : 0;
  const total = subtotal + platformFee + paystackFee;

  const updateQty = (tierId: string, delta: number) => {
    setQuantities((prev) => {
      const next = Math.max(0, Math.min(10, (prev[tierId] ?? 0) + delta));
      return { ...prev, [tierId]: next };
    });
  };

  return (
    <div className="bg-paper">
      {/* Dev preview switcher */}
      <div className="border-b border-border-warm bg-surface/60 px-4 py-2">
        <div className="mx-auto flex max-w-7xl items-center gap-3 font-mono text-[10px] uppercase tracking-widest text-muted-ink">
          <span>Preview:</span>
          <Link
            to="/events/$id"
            params={{ id: "paid-sample" }}
            className={cn(
              "rounded-full border px-2.5 py-1 transition-colors",
              id === "paid-sample"
                ? "border-ember bg-ember/10 text-ember"
                : "border-border-warm hover:border-ink/30",
            )}
          >
            Paid Event
          </Link>
          <Link
            to="/events/$id"
            params={{ id: "invite-sample" }}
            className={cn(
              "rounded-full border px-2.5 py-1 transition-colors",
              id === "invite-sample"
                ? "border-sage bg-sage/10 text-sage"
                : "border-border-warm hover:border-ink/30",
            )}
          >
            Invitation Event
          </Link>
          <span className="ml-auto italic opacity-70">dev-only — removed before launch</span>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 md:py-10">
        {/* Breadcrumb */}
        <nav className="mb-6 text-sm text-muted-ink">
          <Link to="/events" className="hover:text-ink">Browse Events</Link>
          <span className="mx-2">→</span>
          <Link to="/events" className="hover:text-ink">{event.category}</Link>
          <span className="mx-2">→</span>
          <span className="text-ink">{event.title}</span>
        </nav>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          {/* LEFT */}
          <div className="min-w-0 space-y-10">
            {/* Hero image */}
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-gradient-to-br from-ink/10 to-ink/5">
              <div className="flex h-full w-full items-center justify-center font-display text-3xl text-ink/30">
                Event Image
              </div>
              <div className="absolute left-4 top-4">
                <Badge variant={isPaid ? "paid" : "invitation"}>
                  {isPaid ? "Paid Ticket" : "Invitation Only"}
                </Badge>
              </div>
            </div>

            {/* Title */}
            <div>
              <h1 className="font-display text-4xl text-ink md:text-5xl">{event.title}</h1>
              <div className="mt-5 grid gap-2 font-mono text-xs uppercase tracking-wider text-muted-ink sm:grid-cols-2">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 shrink-0" />
                  <span>{event.date}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 shrink-0" />
                  <span className="truncate">{event.venue}, {event.city}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 shrink-0" />
                  <span>{event.category}</span>
                </div>
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 shrink-0" />
                  <span>{event.organizer}</span>
                </div>
              </div>
            </div>

            {/* About */}
            <section>
              <h2 className="mb-3 font-sans text-lg font-semibold text-ink">About This Event</h2>
              <div className="space-y-4 text-charcoal/80">
                {event.description.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </section>

            {/* Ticket tiers — paid only */}
            {event.type === "paid" && (
              <section>
                <h2 className="mb-3 font-sans text-lg font-semibold text-ink">Ticket Tiers</h2>
                <div className="overflow-hidden rounded-xl border border-border-warm bg-surface">
                  {event.tiers.map((tier, i) => {
                    const qty = quantities[tier.id] ?? 0;
                    return (
                      <div
                        key={tier.id}
                        className={cn(
                          "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto_auto]",
                          i < event.tiers.length - 1 && "border-b border-border-warm",
                          tier.soldOut && "opacity-50",
                        )}
                      >
                        <div className="min-w-0">
                          <p className="font-sans font-semibold text-ink">{tier.name}</p>
                          <p className="text-sm text-muted-ink">{tier.description}</p>
                          <p className="mt-1 font-mono text-[10px] uppercase tracking-widest">
                            <span className={tier.soldOut ? "text-muted-ink" : "text-sage"}>
                              {tier.soldOut ? "Sold Out" : "Available"}
                            </span>
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-display text-2xl font-bold text-ember">
                            {naira(tier.price)}
                          </p>
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                          {!tier.soldOut && (
                            <div className="flex items-center gap-2 justify-self-end">
                              <button
                                type="button"
                                onClick={() => updateQty(tier.id, -1)}
                                disabled={qty === 0}
                                className="grid h-9 w-9 place-items-center rounded-lg border border-border-warm text-ink transition-colors hover:border-ink disabled:opacity-30"
                                aria-label={`Decrease ${tier.name}`}
                              >
                                <Minus className="h-4 w-4" />
                              </button>
                              <span className="w-8 text-center font-mono text-sm">{qty}</span>
                              <button
                                type="button"
                                onClick={() => updateQty(tier.id, 1)}
                                disabled={qty >= 10}
                                className="grid h-9 w-9 place-items-center rounded-lg border border-border-warm text-ink transition-colors hover:border-ink disabled:opacity-30"
                                aria-label={`Increase ${tier.name}`}
                              >
                                <Plus className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Location */}
            <section>
              <h2 className="mb-3 font-sans text-lg font-semibold text-ink">Location</h2>
              <p className="font-sans font-semibold text-ink">{event.venue}</p>
              <p className="mb-4 text-muted-ink">{event.address}</p>
              <div className="grid aspect-[16/8] w-full place-items-center rounded-xl bg-muted text-muted-ink">
                <MapPinned className="h-10 w-10" />
              </div>
            </section>
          </div>

          {/* RIGHT — sticky purchase panel */}
          <aside className="hidden lg:block">
            <div className="sticky top-24">
              {event.type === "paid" ? (
                <PaidPanel
                  event={event}
                  selections={selections}
                  subtotal={subtotal}
                  platformFee={platformFee}
                  paystackFee={paystackFee}
                  total={total}
                  totalQty={totalQty}
                  onCheckout={onCheckout}
                />
              ) : (
                <InvitationPanel event={event} onClaim={onClaimRsvp} />
              )}
            </div>
          </aside>

          {/* Mobile panel — stacked at bottom (above the fixed bar) */}
          <div className="lg:hidden">
            {event.type === "paid" ? (
              <PaidPanel
                event={event}
                selections={selections}
                subtotal={subtotal}
                platformFee={platformFee}
                paystackFee={paystackFee}
                total={total}
                totalQty={totalQty}
                onCheckout={onCheckout}
              />
            ) : (
              <InvitationPanel event={event} onClaim={onClaimRsvp} />
            )}
          </div>
        </div>
      </div>

      {/* Mobile fixed bottom bar */}
      <div className="sticky bottom-0 z-40 border-t border-border-warm bg-surface/95 backdrop-blur px-4 py-3 shadow-lg lg:hidden">
        {event.type === "paid" ? (
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              {totalQty > 0 ? (
                <>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">Total</p>
                  <p className="font-display text-xl font-bold text-ink">{naira(total)}</p>
                </>
              ) : (
                <p className="font-sans text-sm font-medium text-muted-ink">Select tickets above</p>
              )}
            </div>
            <Button onClick={onCheckout} disabled={totalQty === 0} className="shrink-0">
              Get Tickets
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">Entry</p>
              <p className="font-display text-xl font-bold text-sage">Free RSVP</p>
            </div>
            <Button onClick={onClaimRsvp} variant="sage" className="shrink-0">Claim Invitation</Button>
          </div>
        )}
      </div>
    </div>
  );
}

function TrustSignals({ paid }: { paid: boolean }) {
  const items = [
    { icon: Lock, label: paid ? "Secure payment" : "Free entry" },
    { icon: Mail, label: "QR ticket sent to email" },
    { icon: CheckCircle2, label: "Instant confirmation" },
  ];
  return (
    <div className="mt-5 grid grid-cols-3 gap-2 border-t border-border-warm pt-4">
      {items.map(({ icon: Icon, label }) => (
        <div key={label} className="flex flex-col items-center gap-1 text-center">
          <Icon className="h-4 w-4 text-muted-ink" />
          <span className="font-mono text-[9px] uppercase tracking-wider leading-tight text-muted-ink">
            {label}
          </span>
        </div>
      ))}
    </div>
  );
}

function PaidPanel({
  event,
  selections,
  subtotal,
  platformFee,
  paystackFee,
  total,
  totalQty,
  onCheckout,
}: {
  event: PaidEvent;
  selections: { tier: Tier; qty: number }[];
  subtotal: number;
  platformFee: number;
  paystackFee: number;
  total: number;
  totalQty: number;
  onCheckout: () => void;
}) {
  return (
    <div className="rounded-2xl border border-border-warm bg-surface p-6 shadow-sm">
      <h3 className="font-display text-2xl text-ink">Get Tickets</h3>
      <p className="mt-1 text-sm text-muted-ink">{event.title}</p>

      <div className="mt-5 space-y-2 border-t border-border-warm pt-5">
        {selections.length === 0 ? (
          <p className="text-sm italic text-muted-ink">Select ticket quantities above.</p>
        ) : (
          selections.map((s) => (
            <div key={s.tier.id} className="flex items-baseline justify-between text-sm">
              <span className="text-ink">
                {s.tier.name} <span className="text-muted-ink">× {s.qty}</span>
              </span>
              <span className="font-mono text-ink">{naira(s.tier.price * s.qty)}</span>
            </div>
          ))
        )}
      </div>

      <div className="mt-5 space-y-2 border-t border-border-warm pt-5 text-sm">
        <Row label="Tickets subtotal" value={naira(subtotal)} />
        <Row label={`Platform fee (₦150 × ${totalQty})`} value={naira(platformFee)} />
        <Row label="Paystack processing fee" value={naira(paystackFee)} />
        <div className="my-3 border-t border-dashed border-border-warm" />
        <div className="flex items-baseline justify-between">
          <span className="font-sans text-sm font-semibold text-ink">Total</span>
          <span className="font-display text-2xl font-bold text-ink">{naira(total)}</span>
        </div>
      </div>

      <Button onClick={onCheckout} disabled={totalQty === 0} className="mt-5 h-12 w-full text-base">
        Proceed to Checkout
      </Button>
      <p className="mt-3 text-center text-[11px] text-muted-ink">
        You'll be asked to log in or create a free account before payment.
      </p>

      <TrustSignals paid />
    </div>
  );
}

function InvitationPanel({ event, onClaim }: { event: InvitationEvent; onClaim: () => void }) {
  const { claimed, total } = event.capacity;
  const pct = Math.min(100, (claimed / total) * 100);
  return (
    <div className="rounded-2xl border border-border-warm bg-surface p-6 shadow-sm">
      <h3 className="font-display text-2xl text-ink">Claim Your Invitation</h3>
      <p className="mt-1 text-sm text-muted-ink">{event.title}</p>

      <div className="mt-5 border-t border-border-warm pt-5">
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">Entry</p>
        <p className="font-display text-3xl font-bold text-sage">Free RSVP</p>
        <p className="mt-2 text-sm text-muted-ink">Hosted by {event.organizer}</p>
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-baseline justify-between text-sm">
          <span className="text-ink">Spots claimed</span>
          <span className="font-mono text-muted-ink">{claimed} / {total}</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-border-warm">
          <div className="h-full rounded-full bg-sage transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <Button onClick={onClaim} variant="sage" className="mt-6 h-12 w-full text-base">
        Claim My RSVP
      </Button>
      <p className="mt-3 text-center text-[11px] text-muted-ink">
        You'll need a free Safwah account to claim your invitation.
      </p>

      <TrustSignals paid={false} />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className="text-muted-ink">{label}</span>
      <span className="font-mono text-ink">{value}</span>
    </div>
  );
}
