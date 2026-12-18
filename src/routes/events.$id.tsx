import { isHtml, RICH_CLASS } from "@/lib/richText";
import { GuestAccessSheet } from "@/components/GuestAccessSheet";
import {
  CheckoutAnswersDialog,
  type CheckoutAnswerInput,
} from "@/components/CheckoutAnswersDialog";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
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
  Video,
  AlertTriangle,
  Loader2,
  Share2,
} from "lucide-react";
import { SponsorStrip } from "@/components/SponsorStrip";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import {
  apiFetch,
  formatEventDate,
  koboToNaira,
  naira,
  type ApiEvent,
  type ApiTier,
  type ApiEventApplication,
  type ApplicationQuestion,
  type EventDetailResponse,
} from "@/lib/api";

type CheckoutOrder = {
  _id: string;
  totalAmount?: number;
  expiresAt?: string;
};
type CheckoutResp = { success: boolean; order: CheckoutOrder };
type PayResp = {
  success: boolean;
  authorizationUrl: string;
  reference: string;
  accessCode?: string;
};
type ClaimResp = {
  success: boolean;
  ticket: { ticketCode: string; qrCodeUrl?: string };
};

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined;

export const Route = createFileRoute("/events/$id")({
  head: () => ({ meta: [{ title: "Event · Safwah" }] }),
  component: EventDetail,
});

const CATEGORY_LABELS: Record<string, string> = {
  wedding: "Weddings & Walimah",
  concert: "Concerts & Shows",
  conference: "Conferences & Summits",
  naming: "Naming Ceremonies",
  graduation: "Graduations",
  comedy: "Comedy & Nightlife",
  reunion: "Reunions",
  religious: "Religious Programs",
  dining: "Dining & Catering",
};

function organizerName(event: ApiEvent): string {
  const p = event.organizerProfile;
  if (p && typeof p === "object") {
    return p.businessName ?? p.displayName ?? p.name ?? "Organizer";
  }
  const o = event.organizer;
  if (o && typeof o === "object") {
    return o.fullName ?? o.name ?? "Organizer";
  }
  return "Organizer";
}

function EventDetail() {
  const { id } = Route.useParams();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [event, setEvent] = useState<ApiEvent | null>(null);
  const [tiers, setTiers] = useState<ApiTier[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [groupSizeByTier, setGroupSizeByTier] = useState<Record<string, number>>({});

  // Checkout state
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState<number | null>(null);

  // RSVP state
  const [rsvpBusy, setRsvpBusy] = useState(false);
  const [rsvpError, setRsvpError] = useState<string | null>(null);
  const [rsvpTicket, setRsvpTicket] = useState<ClaimResp["ticket"] | null>(null);
  const [rsvpAlready, setRsvpAlready] = useState(false);
  const [rsvpFull, setRsvpFull] = useState(false);

  // Email-only sheet for logged-out visitors who tap Buy / Claim
  const [guestSheet, setGuestSheet] = useState<"buy" | "claim" | "verify" | null>(null);
  // Checkout extras: ask the organizer's questions before checkout or RSVP.
  const [askAnswers, setAskAnswers] = useState<"buy" | "claim" | null>(null);
  const answersRef = useRef<CheckoutAnswerInput[] | null>(null);

  // Application-gate state — only relevant when event.applicationRequired
  const [applicationStatus, setApplicationStatus] = useState<
    "unknown" | "none" | "pending" | "approved" | "rejected" | "loggedOut"
  >("unknown");

  const [applicationAnswers, setApplicationAnswers] = useState<Record<string, string>>({});

  const [applyBusy, setApplyBusy] = useState(false);

  const [applyError, setApplyError] = useState<string | null>(null);

  // Registration closed only affects NEW people: on gated events, anyone who
  // has applied (pending/rejected/approved) keeps their own status view, and
  // approved applicants can still buy/claim. On non-gated events, someone who
  // already claimed keeps seeing their ticket.
  const hasEnded = !!event?.endDate && new Date(event.endDate) < new Date();
  const baseClosed = hasEnded
    ? !rsvpTicket && !rsvpAlready
    : !!event?.registrationClosed &&
      (event?.applicationRequired
        ? applicationStatus === "none" || applicationStatus === "loggedOut"
        : !rsvpTicket && !rsvpAlready);

  // Optional registration window on free events (opens / closes dates).
  const regStart = event?.registrationStartDate ? new Date(event.registrationStartDate) : null;
  const regEnd = event?.registrationEndDate ? new Date(event.registrationEndDate) : null;
  const regNow = new Date();
  const regNotStarted = event?.eventType === "invitation" && !!regStart && regNow < regStart;
  const regEnded = event?.eventType === "invitation" && !!regEnd && regNow > regEnd;
  const windowBlocks =
    (regNotStarted || regEnded) &&
    (event?.applicationRequired
      ? applicationStatus === "none" || applicationStatus === "loggedOut"
      : !rsvpTicket && !rsvpAlready);
  const showClosed = baseClosed || windowBlocks;
  const opensAtIso =
    regNotStarted && !hasEnded && !event?.registrationClosed && regStart
      ? regStart.toISOString()
      : null;
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setError(false);
    setQuantities({});
    setGroupSizeByTier({});
    apiFetch<EventDetailResponse>(`/api/events/${id}`)
      .then((data) => {
        if (cancelled) return;
        setEvent(data.event);
        setTiers(data.tiers ?? []);
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = (err as { message?: string })?.message ?? "";
        if (/not found/i.test(msg) || /invalid id/i.test(msg)) setNotFound(true);
        else setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!event?.applicationRequired) {
      setApplicationStatus("none");
      return;
    }
    if (!isAuthenticated) {
      // Show the questions to everyone. A first-time visitor must never meet a
      // login wall before they can see what they're applying for — that is
      // exactly where they leave. Identity is collected at submit instead,
      // through the same guest sheet the RSVP claim already uses.
      //
      // Someone who already applied and returns logged out sees the form again,
      // but the moment the guest sheet signs them in this effect re-runs with
      // their real status and the panel switches to it.
      setApplicationStatus("none");
      return;
    }
    let cancelled = false;
    apiFetch<{ success: boolean; application: ApiEventApplication | null }>(
      `/api/events/${event._id}/my-application`,
    )
      .then((d) => {
        if (cancelled) return;
        // A submit already in flight is newer than this answer. Don't let a
        // stale "none" overwrite it and show the questions again.
        if (submittingApplyRef.current && !d.application) return;
        setApplicationStatus(d.application ? d.application.status : "none");
      })
      .catch(() => {
        if (!cancelled) setApplicationStatus("none");
      });
    return () => {
      cancelled = true;
    };
  }, [event, isAuthenticated]);

  const redirectPath = `/events/${id}`;

  // login() writes the token to localStorage synchronously, so right after
  // the guest sheet signs someone in we can continue before React re-renders.
  const hasSession = () => isAuthenticated || !!window.localStorage.getItem("safwah_token");

  // Set when an application submit was paused to collect an email, so the guest
  // sheet can finish the job rather than making them press Apply twice.
  const pendingApplyRef = useRef(false);

  // Set the moment an application POST begins. The status fetch fires at the
  // same instant — both are triggered by the session appearing — so without
  // this, a fetch that resolves first reports "no application yet" and puts a
  // blank form back in front of someone who has already submitted.
  const submittingApplyRef = useRef(false);

  // Set when a returning applicant signs in purely to see their status, so the
  // guest sheet doesn't also fire a checkout or an RSVP claim on the way out.
  const statusCheckOnlyRef = useRef(false);
  // Paid tickets need a confirmed email (receipts and payment updates), so an
  // unverified session goes through the 6-digit code step first.
  const sessionState = (): "none" | "unverified" | "ok" => {
    try {
      if (!window.localStorage.getItem("safwah_token")) return "none";
      const raw = window.localStorage.getItem("safwah_user");
      const u = raw ? (JSON.parse(raw) as { isVerified?: boolean }) : null;
      return u && u.isVerified === false ? "unverified" : "ok";
    } catch {
      return "ok";
    }
  };

  const onCheckout = async () => {
    const state = sessionState();
    if (state === "none") {
      setGuestSheet("buy");
      return;
    }
    if (state === "unverified") {
      setGuestSheet("verify");
      return;
    }
    if (!event) return;
    if ((event.checkoutFields?.length ?? 0) > 0 && !answersRef.current) {
      setAskAnswers("buy");
      return;
    }
    setCheckoutBusy(true);
    setCheckoutError(null);
    try {
      const items = selections.map((s) => ({
        tierId: s.tier._id,
        quantity: s.qty,
        groupSize: s.groupSize,
      }));
      const orderResp = await apiFetch<CheckoutResp>("/api/orders/checkout", {
        method: "POST",
        body: JSON.stringify({
          eventId: event._id,
          items,
          answers: answersRef.current ?? undefined,
        }),
      });
      const order = orderResp.order;
      if (order.expiresAt) {
        setHoldExpiresAt(new Date(order.expiresAt).getTime());
      } else {
        setHoldExpiresAt(Date.now() + 10 * 60 * 1000);
      }
      const payResp = await apiFetch<PayResp>(`/api/orders/${order._id}/pay`, { method: "POST" });
      try {
        window.localStorage.setItem("safwah_pending_reference", payResp.reference);
        window.localStorage.setItem("safwah_pending_order_id", order._id);
      } catch {
        /* ignore */
      }
      const callbackUrl = `${window.location.origin}/payment/verify`;
      const redirectUrl = `${payResp.authorizationUrl}?callback_url=${encodeURIComponent(callbackUrl)}`;
      window.location.href = redirectUrl;
    } catch (err) {
      const status =
        (err as { status?: number; statusCode?: number })?.status ??
        (err as { statusCode?: number })?.statusCode;
      const msg = String((err as { message?: string })?.message ?? "");
      let display = "Something went wrong. Please try again.";
      if (status === 409 || /not enough|available|sold out/i.test(msg)) {
        display = "Not enough tickets available. Please reduce your quantity.";
      } else if (status === 410 || /expired/i.test(msg)) {
        display = "Your session expired. Please start again.";
      } else if (/could not init|paystack|payment/i.test(msg)) {
        display = "Could not initialize payment. Please try again.";
      } else if (status === 403 || /verify.*email/i.test(msg)) {
        display =
          "Please verify your email address before purchasing tickets. Check your inbox for the verification link.";
      }
      setCheckoutError(display);
      setCheckoutBusy(false);
      setHoldExpiresAt(null);
    }
  };

  const onClaimRsvp = async () => {
    if (!hasSession()) {
      setGuestSheet("claim");
      return;
    }
    if (!event) return;
    if ((event.checkoutFields?.length ?? 0) > 0 && !answersRef.current) {
      setAskAnswers("claim");
      return;
    }
    setRsvpBusy(true);
    setRsvpError(null);
    try {
      const resp = await apiFetch<ClaimResp>(`/api/invitations/${event._id}/claim`, {
        method: "POST",
        body: JSON.stringify({ answers: answersRef.current ?? undefined }),
      });
      setRsvpTicket(resp.ticket);
    } catch (err) {
      const status =
        (err as { status?: number; statusCode?: number })?.status ??
        (err as { statusCode?: number })?.statusCode;
      const msg = String((err as { message?: string })?.message ?? "");
      if (status === 401 || /unauthor/i.test(msg)) {
        navigate({ to: "/login", search: { redirect: redirectPath } as never });
        return;
      }
      if (status === 409 || /already/i.test(msg)) {
        setRsvpAlready(true);
      } else if (status === 410 || /full|capacity/i.test(msg)) {
        setRsvpFull(true);
      } else {
        setRsvpError("Something went wrong. Please try again.");
      }
    } finally {
      setRsvpBusy(false);
    }
  };

  const onSubmitApplication = async () => {
    // Collect the work first, ask for identity last. Their answers are already
    // typed, which is the moment they'll happily hand over an email address.
    if (!hasSession()) {
      pendingApplyRef.current = true;
      setGuestSheet("claim");
      return;
    }
    if (!event) return;
    submittingApplyRef.current = true;
    setApplyBusy(true);
    setApplyError(null);
    try {
      const answers = (event.applicationForm?.questions ?? []).map((q) => ({
        questionId: q.id,
        value: applicationAnswers[q.id] ?? "",
      }));
      await apiFetch(`/api/events/${event._id}/apply`, {
        method: "POST",
        body: JSON.stringify({ answers }),
      });
      setApplicationStatus("pending");
    } catch (err) {
      const msg = String((err as { message?: string })?.message ?? "");
      setApplyError(msg || "Something went wrong. Please try again.");
    } finally {
      setApplyBusy(false);
    }
  };

  const selections = useMemo(() => {
    return tiers
      .map((t) => {
        const groupSize = groupSizeByTier[t._id] ?? 1;
        const discount =
          groupSize > 1
            ? (t.groupDiscounts?.find((gd) => gd.groupSize === groupSize)?.discountPerPerson ?? 0)
            : 0;
        const unitPrice = (t.price - discount) * groupSize;
        return { tier: t, qty: quantities[t._id] ?? 0, groupSize, unitPrice };
      })
      .filter((s) => s.qty > 0);
  }, [tiers, quantities, groupSizeByTier]);
  const subtotalKobo = selections.reduce((sum, s) => sum + s.unitPrice * s.qty, 0);
  const subtotal = koboToNaira(subtotalKobo);
  const totalQty = selections.reduce((sum, s) => sum + s.qty, 0);
  const platformFee = totalQty * 150;
  const paystackFee = subtotal > 0 ? Math.ceil((subtotal + 100) / (1 - 0.039)) - subtotal : 0;
  const total = subtotal + platformFee + paystackFee;

  const updateQty = (tier: ApiTier, delta: number) => {
    const groupSize = groupSizeByTier[tier._id] ?? 1;
    const maxByStock =
      tier.availableCount != null
        ? Math.floor(tier.availableCount / groupSize)
        : (tier.maxPerOrder ?? 10);
    const max = Math.min(tier.maxPerOrder ?? 10, maxByStock);
    setQuantities((prev) => {
      const next = Math.max(0, Math.min(max, (prev[tier._id] ?? 0) + delta));
      return { ...prev, [tier._id]: next };
    });
  };

  const selectGroupSize = (tier: ApiTier, groupSize: number) => {
    setGroupSizeByTier((prev) => ({ ...prev, [tier._id]: groupSize }));
    setQuantities((prev) => ({ ...prev, [tier._id]: 0 })); // reset qty — stock math changes with group size
  };

  if (loading) return <DetailSkeleton />;
  if (notFound) return <NotFoundState />;
  if (error || !event)
    return <ErrorState onRetry={() => navigate({ to: "/events/$id", params: { id } })} />;

  const isPaid = event.eventType === "paid";
  const categoryLabel = event.category ? (CATEGORY_LABELS[event.category] ?? event.category) : "";
  const venueName = event.venue?.name ?? "";
  const cityLine = [event.venue?.city, event.venue?.state].filter(Boolean).join(", ");
  const addressLine = Array.from(
    new Map(
      [event.venue?.address, event.venue?.city, event.venue?.state, event.venue?.country]
        .filter(Boolean)
        .flatMap((part) => String(part).split(","))
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => [part.toLowerCase(), part] as const),
    ).values(),
  ).join(", ");
  const descriptionIsHtml = isHtml(event.description ?? "");
  const descriptionParas = (event.description ?? "")
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const capacity = event.invitation?.totalCapacity ?? 0;
  const claimed = event.invitation?.claimedCount ?? 0;
  const isFull = !isPaid && capacity > 0 && claimed >= capacity;

  return (
    <div className="bg-paper">
      <CheckoutAnswersDialog
        open={askAnswers !== null}
        fields={event.checkoutFields ?? []}
        submitLabel={askAnswers === "claim" ? "Get my ticket" : "Continue to payment"}
        onCancel={() => setAskAnswers(null)}
        onSubmit={(answers) => {
          answersRef.current = answers;
          const kind = askAnswers;
          setAskAnswers(null);
          const run = kind === "claim" ? onClaimRsvp() : onCheckout();
          void run.finally(() => {
            answersRef.current = null;
          });
        }}
      />
      <GuestAccessSheet
        key={guestSheet ?? "closed"}
        open={guestSheet !== null}
        purpose={guestSheet ?? "buy"}
        redirectPath={redirectPath}
        onClose={() => setGuestSheet(null)}
        onReady={() => {
          const next = guestSheet;
          setGuestSheet(null);
          if (statusCheckOnlyRef.current) {
            statusCheckOnlyRef.current = false;
            // Nothing to do — the status effect re-runs now that a session
            // exists and swaps the form for their real application state.
            return;
          }
          if (pendingApplyRef.current) {
            pendingApplyRef.current = false;
            void onSubmitApplication();
            return;
          }
          if (next === "buy" || next === "verify") void onCheckout();
          else if (next === "claim") void onClaimRsvp();
        }}
      />
      <div className="mx-auto max-w-7xl px-4 py-8 md:py-10">
        <nav className="mb-6 text-sm text-muted-ink">
          <Link to="/events" className="hover:text-ink">
            Browse Events
          </Link>
          {categoryLabel && (
            <>
              <span className="mx-2">→</span>
              <Link to="/events" className="hover:text-ink">
                {categoryLabel}
              </Link>
            </>
          )}
          <span className="mx-2">→</span>
          <span className="text-ink">{event.title}</span>
        </nav>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-10">
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-gradient-to-br from-ink/10 to-ink/5">
              {event.coverImage ? (
                <img
                  src={event.coverImage}
                  alt={event.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-display text-3xl text-ink/30">
                  Event Image
                </div>
              )}
              <div className="absolute left-4 top-4">
                <Badge variant={isPaid ? "paid" : "invitation"}>
                  {isPaid ? "Paid Ticket" : "Invitation Only"}
                </Badge>
              </div>
            </div>

            <SponsorStrip sponsors={event.sponsors} />

            <div>
              <div className="flex items-start justify-between gap-3">
                <h1 className="font-display text-4xl text-ink md:text-5xl">{event.title}</h1>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(window.location.href);
                    toast.success("Link copied");
                  }}
                  className="mt-2 flex shrink-0 items-center gap-1.5 rounded-full border border-border-warm px-3 py-1.5 text-xs font-mono uppercase tracking-wider text-muted-ink transition-colors hover:text-ink"
                  aria-label="Copy event link"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </button>
              </div>
              {event.merchEnabled && (
                <Link
                  to="/events/$id/merch"
                  params={{ id }}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-brand-purple px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-brand-purple/90"
                >
                  Shop
                </Link>
              )}
              <div className="mt-5 grid min-w-0 gap-2 font-mono text-xs uppercase tracking-wider text-muted-ink sm:grid-cols-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Calendar className="h-4 w-4 shrink-0" />
                  <span className="truncate">{formatEventDate(event.startDate)}</span>
                </div>
                <div className="flex min-w-0 items-center gap-2">
                  {event.isOnline ? (
                    <Video className="h-4 w-4 shrink-0" />
                  ) : (
                    <MapPin className="h-4 w-4 shrink-0" />
                  )}
                  <span className="truncate">
                    {event.isOnline
                      ? "Online event"
                      : [venueName, cityLine].filter(Boolean).join(", ")}
                  </span>
                </div>
                <div className="flex min-w-0 items-center gap-2">
                  <Tag className="h-4 w-4 shrink-0" />
                  <span className="truncate">{categoryLabel}</span>
                </div>
                <div className="flex min-w-0 items-center gap-2">
                  <User className="h-4 w-4 shrink-0" />
                  <span className="truncate">{organizerName(event)}</span>
                </div>
              </div>
            </div>

            <section>
              <h2 className="mb-3 font-sans text-lg font-semibold text-ink">About This Event</h2>
              <div className="space-y-4 text-charcoal/80">
                {descriptionParas.length === 0 ? (
                  <p className="italic text-muted-ink">No description provided.</p>
                ) : descriptionIsHtml ? (
                  <div
                    className={RICH_CLASS}
                    dangerouslySetInnerHTML={{ __html: event.description ?? "" }}
                  />
                ) : (
                  descriptionParas.map((p, i) => <p key={i}>{p}</p>)
                )}
              </div>
            </section>

            {isPaid && tiers.length > 0 && (
              <section>
                <h2 className="mb-3 font-sans text-lg font-semibold text-ink">Ticket Tiers</h2>
                <div className="overflow-hidden rounded-xl border border-border-warm bg-surface">
                  {tiers.map((tier, i) => {
                    const groupSize = groupSizeByTier[tier._id] ?? 1;
                    const qty = quantities[tier._id] ?? 0;
                    const soldOut = tier.isSoldOut;
                    const now = new Date();
                    const notYetOpen = !!tier.salesStartDate && now < new Date(tier.salesStartDate);
                    const salesClosed = !!tier.salesEndDate && now > new Date(tier.salesEndDate);
                    const unavailable = soldOut || notYetOpen || salesClosed;
                    let statusLabel = "Available";
                    let statusClass = "text-sage";
                    if (soldOut) {
                      statusLabel = "Sold Out";
                      statusClass = "text-muted-ink";
                    } else if (notYetOpen) {
                      statusLabel = "Coming Soon";
                      statusClass = "text-muted-ink";
                    } else if (salesClosed) {
                      statusLabel = "Sales Closed";
                      statusClass = "text-muted-ink";
                    }
                    const discount =
                      groupSize > 1
                        ? (tier.groupDiscounts?.find((gd) => gd.groupSize === groupSize)
                            ?.discountPerPerson ?? 0)
                        : 0;
                    const displayPrice = (tier.price - discount) * groupSize;
                    return (
                      <div
                        key={tier._id}
                        className={cn(
                          "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto_auto]",
                          i < tiers.length - 1 && "border-b border-border-warm",
                          unavailable && "opacity-50",
                        )}
                      >
                        <div className="col-span-2 min-w-0 sm:col-span-3">
                          <p className="font-sans font-semibold text-ink">{tier.name}</p>
                          {tier.description && (
                            <p className="text-sm text-muted-ink">{tier.description}</p>
                          )}
                          <p className="mt-1 font-mono text-[10px] uppercase tracking-widest">
                            <span className={statusClass}>{statusLabel}</span>
                          </p>
                          {!unavailable && !!tier.groupDiscounts?.length && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => selectGroupSize(tier, 1)}
                                className={cn(
                                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                                  groupSize === 1
                                    ? "border-ink bg-ink text-paper"
                                    : "border-border-warm text-ink hover:border-ink",
                                )}
                              >
                                Just for me
                              </button>
                              {tier.groupDiscounts.map((gd) => (
                                <button
                                  key={gd.groupSize}
                                  type="button"
                                  onClick={() => selectGroupSize(tier, gd.groupSize)}
                                  className={cn(
                                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                                    groupSize === gd.groupSize
                                      ? "border-ink bg-ink text-paper"
                                      : "border-border-warm text-ink hover:border-ink",
                                  )}
                                >
                                  Group of {gd.groupSize}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="font-display text-2xl font-bold text-brand-purple">
                            {naira(koboToNaira(displayPrice))}
                          </p>
                          {groupSize > 1 && (
                            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">
                              {naira(koboToNaira(tier.price - discount))}/person · Admits{" "}
                              {groupSize}
                            </p>
                          )}
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                          {!unavailable && (
                            <div className="flex items-center gap-2 justify-self-end">
                              <button
                                type="button"
                                onClick={() => updateQty(tier, -1)}
                                disabled={qty === 0}
                                className="grid h-9 w-9 place-items-center rounded-lg border border-border-warm text-ink transition-colors hover:border-ink disabled:opacity-30"
                                aria-label={`Decrease ${tier.name}`}
                              >
                                <Minus className="h-4 w-4" />
                              </button>
                              <span className="w-8 text-center font-mono text-sm">{qty}</span>
                              <button
                                type="button"
                                onClick={() => updateQty(tier, 1)}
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

            <section>
              <h2 className="mb-3 font-sans text-lg font-semibold text-ink">
                {event.isOnline ? "How to join" : "Location"}
              </h2>
              {event.isOnline ? (
                <div className="rounded-xl border border-border-warm p-4">
                  <p className="font-sans font-semibold text-ink">This event is online</p>
                  <p className="mt-1 text-sm text-muted-ink">
                    Your access code and joining link are sent with your ticket. The meeting link is
                    never shown publicly, and each code admits one person.
                  </p>
                </div>
              ) : (
                <>
                  <p className="font-sans font-semibold text-ink">{venueName}</p>
                  <p className={event.venue?.directions ? "text-muted-ink" : "mb-4 text-muted-ink"}>
                    {addressLine}
                  </p>
                  {event.venue?.directions && (
                    <p className="mb-4 mt-1 text-sm text-ink">
                      <span className="font-semibold">Directions:</span> {event.venue.directions}
                    </p>
                  )}
                  {MAPBOX_TOKEN && event.venue?.lat && event.venue?.lng ? (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venueName}, ${addressLine}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block overflow-hidden rounded-xl border border-border-warm"
                    >
                      <img
                        src={`https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/pin-l+7444D9(${event.venue.lng},${event.venue.lat})/${event.venue.lng},${event.venue.lat},14,0/1200x400@2x?access_token=${MAPBOX_TOKEN}`}
                        alt={`Map showing ${venueName}`}
                        className="aspect-[16/8] w-full object-cover"
                      />
                    </a>
                  ) : (
                    <div className="grid aspect-[16/8] w-full place-items-center rounded-xl bg-muted text-muted-ink">
                      <MapPinned className="h-10 w-10" />
                    </div>
                  )}
                </>
              )}
            </section>
          </div>

          <aside className="hidden lg:block">
            <div className="sticky top-24">
              {showClosed ? (
                <ClosedPanel
                  ended={hasEnded}
                  opensAt={opensAtIso}
                  paid={isPaid}
                  applicationGated={!!event.applicationRequired}
                  showLogin={applicationStatus === "loggedOut"}
                  redirectPath={redirectPath}
                />
              ) : event.applicationRequired &&
                applicationStatus !== "approved" &&
                applicationStatus !== "unknown" ? (
                <ApplicationPanel
                  onAlreadyApplied={
                    isAuthenticated
                      ? undefined
                      : () => {
                          statusCheckOnlyRef.current = true;
                          setGuestSheet("claim");
                        }
                  }
                  title={event.title}
                  questions={event.applicationForm?.questions ?? []}
                  status={applicationStatus}
                  answers={applicationAnswers}
                  onAnswerChange={(qId, val) =>
                    setApplicationAnswers((prev) => ({ ...prev, [qId]: val }))
                  }
                  onSubmit={onSubmitApplication}
                  busy={applyBusy}
                  errorMsg={applyError}
                  redirectPath={redirectPath}
                />
              ) : isPaid ? (
                <PaidPanel
                  title={event.title}
                  selections={selections}
                  subtotal={subtotal}
                  platformFee={platformFee}
                  paystackFee={paystackFee}
                  total={total}
                  totalQty={totalQty}
                  onCheckout={onCheckout}
                  busy={checkoutBusy}
                  errorMsg={checkoutError}
                  holdExpiresAt={holdExpiresAt}
                />
              ) : (
                <InvitationPanel
                  title={event.title}
                  organizer={organizerName(event)}
                  claimed={claimed}
                  capacity={capacity}
                  isFull={isFull || rsvpFull}
                  onClaim={onClaimRsvp}
                  busy={rsvpBusy}
                  errorMsg={rsvpError}
                  ticket={rsvpTicket}
                  already={rsvpAlready}
                  userEmail={user?.email}
                />
              )}
            </div>
          </aside>

          <div className="lg:hidden">
            {showClosed ? (
              <ClosedPanel
                ended={hasEnded}
                opensAt={opensAtIso}
                paid={isPaid}
                applicationGated={!!event.applicationRequired}
                showLogin={applicationStatus === "loggedOut"}
                redirectPath={redirectPath}
              />
            ) : event.applicationRequired &&
              applicationStatus !== "approved" &&
              applicationStatus !== "unknown" ? (
              <ApplicationPanel
                onAlreadyApplied={
                  isAuthenticated
                    ? undefined
                    : () => {
                        statusCheckOnlyRef.current = true;
                        setGuestSheet("claim");
                      }
                }
                title={event.title}
                questions={event.applicationForm?.questions ?? []}
                status={applicationStatus}
                answers={applicationAnswers}
                onAnswerChange={(qId, val) =>
                  setApplicationAnswers((prev) => ({ ...prev, [qId]: val }))
                }
                onSubmit={onSubmitApplication}
                busy={applyBusy}
                errorMsg={applyError}
                redirectPath={redirectPath}
              />
            ) : isPaid ? (
              <PaidPanel
                title={event.title}
                selections={selections}
                subtotal={subtotal}
                platformFee={platformFee}
                paystackFee={paystackFee}
                total={total}
                totalQty={totalQty}
                onCheckout={onCheckout}
                busy={checkoutBusy}
                errorMsg={checkoutError}
                holdExpiresAt={holdExpiresAt}
              />
            ) : (
              <InvitationPanel
                title={event.title}
                organizer={organizerName(event)}
                claimed={claimed}
                capacity={capacity}
                isFull={isFull || rsvpFull}
                onClaim={onClaimRsvp}
                busy={rsvpBusy}
                errorMsg={rsvpError}
                ticket={rsvpTicket}
                already={rsvpAlready}
                userEmail={user?.email}
              />
            )}
          </div>
        </div>
      </div>

      {!showClosed &&
        !(
          event.applicationRequired &&
          applicationStatus !== "approved" &&
          applicationStatus !== "unknown"
        ) && (
          <div className="sticky bottom-0 z-40 border-t border-[--hairline] bg-surface/95 backdrop-blur px-4 py-3 shadow-lg lg:hidden">
            {isPaid ? (
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  {totalQty > 0 ? (
                    <>
                      <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">
                        Total
                      </p>
                      <p className="font-display text-xl font-bold text-navy-900 [font-variant-numeric:tabular-nums]">
                        {naira(total)}
                      </p>
                    </>
                  ) : (
                    <p className="font-sans text-sm font-medium text-muted-ink">
                      Select tickets above
                    </p>
                  )}
                </div>
                <Button
                  onClick={onCheckout}
                  disabled={totalQty === 0 || checkoutBusy}
                  className="shrink-0"
                >
                  {checkoutBusy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Processing
                    </>
                  ) : (
                    "Get Tickets"
                  )}
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">
                    Entry
                  </p>
                  <p
                    className={cn(
                      "font-display text-xl font-bold",
                      isFull || rsvpFull ? "text-ember" : "text-sage",
                    )}
                  >
                    {isFull || rsvpFull ? "Fully Booked" : rsvpTicket ? "Claimed ✓" : "Free RSVP"}
                  </p>
                </div>
                {!(isFull || rsvpFull) && !rsvpTicket && (
                  <Button
                    onClick={onClaimRsvp}
                    disabled={rsvpBusy}
                    variant="sage"
                    className="shrink-0"
                  >
                    {rsvpBusy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />…
                      </>
                    ) : (
                      "Claim Invitation"
                    )}
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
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

function HoldCountdown({ expiresAt }: { expiresAt: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const remaining = Math.max(0, expiresAt - now);
  const mm = Math.floor(remaining / 60000);
  const ss = Math.floor((remaining % 60000) / 1000);
  const label = `${mm}:${ss.toString().padStart(2, "0")}`;
  return (
    <p className="mt-3 text-center font-mono text-xs text-muted-ink">
      Your tickets are held for {label}
    </p>
  );
}

function PaidPanel({
  title,
  selections,
  subtotal,
  platformFee,
  paystackFee,
  total,
  totalQty,
  onCheckout,
  busy,
  errorMsg,
  holdExpiresAt,
}: {
  title: string;
  selections: { tier: ApiTier; qty: number; groupSize: number; unitPrice: number }[];
  subtotal: number;
  platformFee: number;
  paystackFee: number;
  total: number;
  totalQty: number;
  onCheckout: () => void;
  busy: boolean;
  errorMsg: string | null;
  holdExpiresAt: number | null;
}) {
  return (
    <div className="rounded-3xl border border-[--hairline] bg-surface p-6 shadow-lg">
      <h3 className="font-display text-2xl text-navy-900">Get Tickets</h3>
      <p className="mt-1 text-sm text-muted-ink">{title}</p>
      <div className="mt-5 space-y-2 border-t border-[--hairline] pt-5">
        {selections.length === 0 ? (
          <p className="text-sm italic text-muted-ink">Select ticket quantities above.</p>
        ) : (
          selections.map((s) => (
            <div key={s.tier._id} className="flex items-baseline justify-between text-sm">
              <span className="text-navy-900">
                {s.tier.name}
                {s.groupSize > 1 ? ` (Group of ${s.groupSize})` : ""}{" "}
                <span className="text-muted-ink">× {s.qty}</span>
              </span>
              <span className="font-mono text-navy-900 [font-variant-numeric:tabular-nums]">
                {naira(koboToNaira(s.unitPrice) * s.qty)}
              </span>
            </div>
          ))
        )}
      </div>

      <div className="mt-5 space-y-2 border-t border-[--hairline] pt-5 text-sm">
        <Row label="Tickets subtotal" value={naira(subtotal)} />
        <Row label={`Platform fee (₦150 × ${totalQty})`} value={naira(platformFee)} />
        <Row label="Paystack processing fee" value={naira(paystackFee)} />
        <div className="my-3 border-t border-[--hairline]" />
        <div className="flex items-baseline justify-between">
          <span className="font-sans text-sm font-semibold text-navy-900">Total</span>
          <span className="font-display text-2xl font-bold text-navy-900 [font-variant-numeric:tabular-nums]">
            {naira(total)}
          </span>
        </div>
      </div>

      <Button
        onClick={onCheckout}
        disabled={totalQty === 0 || busy}
        size="lg"
        className="mt-5 w-full"
      >
        {busy ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Processing...
          </>
        ) : (
          "Proceed to Checkout"
        )}
      </Button>

      {holdExpiresAt && busy && <HoldCountdown expiresAt={holdExpiresAt} />}

      {errorMsg ? (
        <p className="mt-3 rounded-lg border border-ember/40 bg-ember/5 px-3 py-2 text-center text-xs text-ember">
          {errorMsg}
        </p>
      ) : (
        <p className="mt-3 text-center text-[11px] text-muted-ink">
          You'll be asked to log in or create a free account before payment.
        </p>
      )}

      <TrustSignals paid />
    </div>
  );
}

function InvitationPanel({
  title,
  organizer,
  claimed,
  capacity,
  isFull,
  onClaim,
  busy,
  errorMsg,
  ticket,
  already,
  userEmail,
}: {
  title: string;
  organizer: string;
  claimed: number;
  capacity: number;
  isFull: boolean;
  onClaim: () => void;
  busy: boolean;
  errorMsg: string | null;
  ticket: { ticketCode: string; qrCodeUrl?: string } | null;
  already: boolean;
  userEmail?: string;
}) {
  const pct = capacity > 0 ? Math.min(100, (claimed / capacity) * 100) : 0;

  if (ticket) {
    return (
      <div className="rounded-2xl border border-border-warm bg-surface p-6 text-center shadow-sm">
        <CheckCircle2 className="mx-auto h-14 w-14 text-sage" strokeWidth={1.5} />
        <h3 className="mt-4 font-display text-3xl text-ink">You're on the list!</h3>
        <p className="mt-2 text-sm text-muted-ink">
          Your QR pass has been sent to {userEmail ?? "your email"}.
        </p>
        {ticket.qrCodeUrl && (
          <img
            src={ticket.qrCodeUrl}
            alt="Your ticket QR"
            className="mx-auto mt-5 h-[200px] w-[200px] rounded-lg border border-border-warm bg-white p-2"
          />
        )}
        <p className="mt-3 font-mono text-sm text-ink">{ticket.ticketCode}</p>
        <Link to="/my-tickets" className="mt-5 inline-block w-full">
          <Button variant="sage" className="h-12 w-full text-base">
            View My Tickets
          </Button>
        </Link>
      </div>
    );
  }

  if (already) {
    return (
      <div className="rounded-2xl border border-border-warm bg-surface p-6 text-center shadow-sm">
        <CheckCircle2 className="mx-auto h-14 w-14 text-sage" strokeWidth={1.5} />
        <h3 className="mt-4 font-display text-2xl text-ink">Already claimed</h3>
        <p className="mt-2 text-sm text-muted-ink">
          You've already claimed your spot for this event.
        </p>
        <Link to="/my-tickets" className="mt-5 inline-block w-full">
          <Button variant="sage" className="h-12 w-full text-base">
            View My Tickets
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border-warm bg-surface p-6 shadow-sm">
      <h3 className="font-display text-2xl text-ink">Claim Your Invitation</h3>
      <p className="mt-1 text-sm text-muted-ink">{title}</p>

      <div className="mt-5 border-t border-border-warm pt-5">
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">Entry</p>
        <p className={cn("font-display text-3xl font-bold", isFull ? "text-ember" : "text-sage")}>
          {isFull ? "Fully Booked" : "Free RSVP"}
        </p>
        <p className="mt-2 text-sm text-muted-ink">Hosted by {organizer}</p>
      </div>

      {capacity > 0 && (
        <div className="mt-5">
          <div className="mb-2 flex items-baseline justify-between text-sm">
            <span className="text-ink">Spots claimed</span>
            <span className="font-mono text-muted-ink">
              {claimed} / {capacity}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-border-warm">
            <div
              className={cn("h-full rounded-full transition-all", isFull ? "bg-ember" : "bg-sage")}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}

      {isFull ? (
        <p className="mt-6 rounded-lg border border-border-warm bg-paper px-4 py-3 text-center text-sm text-ink">
          This event is at full capacity.
        </p>
      ) : (
        <>
          <Button
            onClick={onClaim}
            disabled={busy}
            variant="sage"
            className="mt-6 h-12 w-full text-base"
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Claiming...
              </>
            ) : (
              "Claim My RSVP"
            )}
          </Button>
          {errorMsg ? (
            <p className="mt-3 rounded-lg border border-ember/40 bg-ember/5 px-3 py-2 text-center text-xs text-ember">
              {errorMsg}
            </p>
          ) : (
            <p className="mt-3 text-center text-[11px] text-muted-ink">
              Your QR ticket will be sent to your email.
            </p>
          )}
        </>
      )}

      <TrustSignals paid={false} />
    </div>
  );
}

function ClosedPanel({
  applicationGated,
  paid,
  ended,
  opensAt,
  showLogin,
  redirectPath,
}: {
  applicationGated: boolean;
  paid: boolean;
  ended: boolean;
  opensAt?: string | null;
  showLogin: boolean;
  redirectPath: string;
}) {
  const heading = ended
    ? "Event Ended"
    : opensAt
      ? "Registration Opens Soon"
      : applicationGated
        ? "Applications Closed"
        : paid
          ? "Ticket Sales Paused"
          : "RSVPs Closed";
  const message = ended
    ? "This event has ended and tickets are no longer available."
    : opensAt
      ? (applicationGated ? "Applications" : "RSVPs") +
        " for this event open on " +
        new Date(opensAt).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" }) +
        "."
      : applicationGated
        ? "The organizer is no longer accepting new applications for this event."
        : paid
          ? "The organizer has paused ticket sales for this event."
          : "The organizer is no longer accepting new RSVPs for this event.";
  return (
    <div className="rounded-2xl border border-border-warm bg-surface p-6 text-center">
      <h3 className="font-display text-2xl text-ink">{heading}</h3>
      <p className="mt-2 text-sm text-muted-ink">{message}</p>
      {applicationGated && showLogin && !ended && (
        <p className="mt-4 text-sm text-muted-ink">
          Already applied and approved?{" "}
          <a
            href={"/login?redirect=" + encodeURIComponent(redirectPath)}
            className="font-semibold text-brand-purple hover:underline"
          >
            Log in to continue
          </a>
        </p>
      )}
    </div>
  );
}

function ApplicationPanel({
  title,
  questions,
  status,
  answers,
  onAnswerChange,
  onSubmit,
  busy,
  errorMsg,
  redirectPath,
  onAlreadyApplied,
}: {
  title: string;
  questions: ApplicationQuestion[];
  status: "pending" | "approved" | "rejected" | "none" | "loggedOut";
  answers: Record<string, string>;
  onAnswerChange: (questionId: string, value: string) => void;
  onSubmit: () => void;
  busy: boolean;
  errorMsg: string | null;
  redirectPath: string;
  // Only passed when the visitor is logged out, so someone returning from an
  // approval email has a way back to their status without the old login wall.
  onAlreadyApplied?: () => void;
}) {
  if (status === "loggedOut") {
    return (
      <div className="rounded-2xl border border-border-warm bg-surface p-6 text-center shadow-sm">
        <h3 className="font-display text-2xl text-ink">Log In to Continue</h3>
        <p className="mt-2 text-sm text-muted-ink">
          This event requires an application. Log in to apply, or to check your application status
          if you've already applied.
        </p>
        <Link
          to="/login"
          search={{ redirect: redirectPath } as never}
          className="mt-6 inline-block w-full"
        >
          <Button className="h-12 w-full text-base">Log In</Button>
        </Link>
      </div>
    );
  }

  if (status === "pending") {
    return (
      <div className="rounded-2xl border border-border-warm bg-surface p-6 text-center shadow-sm">
        <Loader2 className="mx-auto h-10 w-10 text-muted-ink" strokeWidth={1.5} />
        <h3 className="mt-4 font-display text-2xl text-ink">Application submitted</h3>
        <p className="mt-2 text-sm text-muted-ink">
          The organizer is reviewing applications. You'll get an email once a decision is made.
        </p>
      </div>
    );
  }

  if (status === "rejected") {
    return (
      <div className="rounded-2xl border border-border-warm bg-surface p-6 text-center shadow-sm">
        <AlertTriangle className="mx-auto h-10 w-10 text-muted-ink" strokeWidth={1.5} />
        <h3 className="mt-4 font-display text-2xl text-ink">Application not approved</h3>
        <p className="mt-2 text-sm text-muted-ink">You weren't selected for this event.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border-warm bg-surface p-6 shadow-sm">
      <h3 className="font-display text-2xl text-ink">Apply to Attend</h3>
      <p className="mt-1 text-sm text-muted-ink">{title}</p>
      <p className="mt-2 text-xs text-muted-ink">
        This event requires an application. The organizer will review your answers before you can
        get a ticket.
      </p>
      {onAlreadyApplied && (
        <p className="mt-2 text-xs text-muted-ink">
          Already applied?{" "}
          <button
            type="button"
            onClick={onAlreadyApplied}
            className="font-medium text-ink underline underline-offset-2"
          >
            Log in to check your status
          </button>
        </p>
      )}

      <div className="mt-5 flex flex-col gap-4 border-t border-border-warm pt-5">
        {questions.map((q) => (
          <div key={q.id}>
            <label className="text-sm font-medium text-ink">
              {q.label}
              {q.required && <span className="text-ember"> *</span>}
            </label>
            {q.type === "textarea" ? (
              <textarea
                rows={3}
                value={answers[q.id] ?? ""}
                onChange={(e) => onAnswerChange(q.id, e.target.value)}
                className="mt-1 w-full rounded-lg border border-border-warm bg-paper px-3 py-2 text-sm text-ink"
              />
            ) : q.type === "select" || q.type === "multiselect" ? (
              <select
                value={answers[q.id] ?? ""}
                onChange={(e) => onAnswerChange(q.id, e.target.value)}
                className="mt-1 w-full rounded-lg border border-border-warm bg-paper px-3 py-2 text-sm text-ink"
              >
                <option value="">Select…</option>
                {(q.options ?? []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type={q.type === "number" ? "number" : "text"}
                value={answers[q.id] ?? ""}
                onChange={(e) => onAnswerChange(q.id, e.target.value)}
                className="mt-1 w-full rounded-lg border border-border-warm bg-paper px-3 py-2 text-sm text-ink"
              />
            )}
          </div>
        ))}
      </div>

      <Button onClick={onSubmit} disabled={busy} className="mt-6 h-12 w-full text-base">
        {busy ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Submitting...
          </>
        ) : (
          "Submit Application"
        )}
      </Button>

      {errorMsg && (
        <p className="mt-3 rounded-lg border border-ember/40 bg-ember/5 px-3 py-2 text-center text-xs text-ember">
          {errorMsg}
        </p>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className="text-[13px] text-muted-ink">{label}</span>
      <span className="font-mono text-navy-900 [font-variant-numeric:tabular-nums]">{value}</span>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:py-10">
      <div className="mb-6 h-4 w-64 animate-pulse rounded bg-ink/10" />
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <div className="aspect-[16/9] w-full animate-pulse rounded-xl bg-ink/10" />
          <div className="h-10 w-3/4 animate-pulse rounded bg-ink/10" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-ink/10" />
          <div className="h-4 w-1/3 animate-pulse rounded bg-ink/10" />
        </div>
        <div className="h-96 w-full animate-pulse rounded-2xl bg-ink/10" />
      </div>
    </div>
  );
}

function NotFoundState() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-6 py-24 text-center">
      <AlertTriangle className="h-16 w-16 text-muted-ink" strokeWidth={1.25} />
      <h1 className="mt-6 font-display text-4xl text-ink">Event not found</h1>
      <p className="mt-2 text-muted-ink">This event may have ended or been removed.</p>
      <Link to="/events" className="mt-6">
        <Button>Browse Events</Button>
      </Link>
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-6 py-24 text-center">
      <AlertTriangle className="h-16 w-16 text-muted-ink" strokeWidth={1.25} />
      <h1 className="mt-6 font-display text-4xl text-ink">Couldn't load event</h1>
      <p className="mt-2 text-muted-ink">Please check your connection and try again.</p>
      <Button onClick={onRetry} className="mt-6">
        Try Again
      </Button>
    </div>
  );
}
