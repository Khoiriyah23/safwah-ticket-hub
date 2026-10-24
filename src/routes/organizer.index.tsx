import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  BarChart3,
  Calendar,
  CalendarCheck,
  ClipboardList,
  EyeOff,
  Megaphone,
  MoreHorizontal,
  Package,
  Pencil,
  Plus,
  ShoppingBag,
  Ticket as TicketIcon,
  Trash2,
  Users,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  apiFetch,
  formatEventDate,
  naira,
  type OrganizerEvent,
  type OrganizerEventsResponse,
} from "@/lib/api";
import { cn } from "@/lib/utils";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";

export const Route = createFileRoute("/organizer/")({
  head: () => ({ meta: [{ title: "My Events · Safwah" }] }),
  component: MyEventsPage,
});

type FreeTierStatus = {
  enabled: boolean;
  eventsAllowed: number;
  eventsUsed: number;
  eventsRemaining: number;
  guestsPerEvent: number;
};

// One shared free-tier status for every event card, fetched once per visit
// (all cards share a single request) and refreshed after a publish.
let freeTierState: FreeTierStatus | null = null;
let freeTierInflight: Promise<void> | null = null;
const freeTierListeners = new Set<(s: FreeTierStatus | null) => void>();

function refreshFreeTier(): Promise<void> {
  if (freeTierInflight) return freeTierInflight;
  freeTierInflight = apiFetch<{ freeTier: FreeTierStatus }>("/api/organizers/free-tier")
    .then((res) => {
      freeTierState = res.freeTier;
    })
    .catch(() => {
      freeTierState = null;
    })
    .finally(() => {
      freeTierInflight = null;
      freeTierListeners.forEach((listener) => listener(freeTierState));
    });
  return freeTierInflight;
}

function useFreeTier(): FreeTierStatus | null {
  const [status, setStatus] = useState<FreeTierStatus | null>(freeTierState);
  useEffect(() => {
    freeTierListeners.add(setStatus);
    void refreshFreeTier();
    return () => {
      freeTierListeners.delete(setStatus);
    };
  }, []);
  return status;
}

// Paid merch orders still waiting for the organizer (pickup or shipping), per
// event. One shared request for all the cards, refreshed whenever My Events
// opens or the tab regains focus.
let merchPendingState: Record<string, number> = {};
let merchPendingInflight: Promise<void> | null = null;
const merchPendingListeners = new Set<(s: Record<string, number>) => void>();

function refreshMerchPending(): Promise<void> {
  if (merchPendingInflight) return merchPendingInflight;
  merchPendingInflight = apiFetch<{ counts: Record<string, number> }>(
    "/api/organizers/merch-orders/summary",
  )
    .then((res) => {
      merchPendingState = res.counts ?? {};
    })
    .catch(() => {
      /* the badge is a convenience — keep the last known counts */
    })
    .finally(() => {
      merchPendingInflight = null;
      merchPendingListeners.forEach((listener) => listener(merchPendingState));
    });
  return merchPendingInflight;
}

function useMerchPending(): Record<string, number> {
  const [counts, setCounts] = useState(merchPendingState);
  useEffect(() => {
    merchPendingListeners.add(setCounts);
    void refreshMerchPending();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshMerchPending();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      merchPendingListeners.delete(setCounts);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return counts;
}

const SCROLL_KEY = "safwah_my_events_scroll";
const SCROLL_PANEL_ID = "organizer-content-scroll";
const SCROLL_TTL_MS = 30 * 60 * 1000;

// On desktop the dashboard scrolls inside its own panel; on phones the page itself scrolls.
function scrollPanel(): HTMLElement | null {
  const panel = document.getElementById(SCROLL_PANEL_ID);
  if (!panel) return null;
  const overflowY = window.getComputedStyle(panel).overflowY;
  return overflowY === "auto" || overflowY === "scroll" ? panel : null;
}

function saveMyEventsScroll(firstEventId?: string) {
  try {
    const panel = scrollPanel();
    const y = panel ? panel.scrollTop : window.scrollY;
    window.sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ y, at: Date.now(), firstEventId }));
  } catch {
    /* storage unavailable — losing the scroll position is harmless */
  }
}

// Returns the saved position once, and only if it is still fresh and the list
// hasn't changed at the top (e.g. a new event was created in the meantime).
function takeSavedScroll(firstEventId?: string): number | null {
  try {
    const raw = window.sessionStorage.getItem(SCROLL_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(SCROLL_KEY);
    const saved = JSON.parse(raw) as { y: number; at: number; firstEventId?: string };
    if (!Number.isFinite(saved.y) || saved.y <= 0) return null;
    if (Date.now() - saved.at > SCROLL_TTL_MS) return null;
    if (saved.firstEventId !== firstEventId) return null;
    return saved.y;
  } catch {
    return null;
  }
}

function applyScroll(y: number) {
  const panel = scrollPanel();
  if (panel) panel.scrollTop = y;
  else window.scrollTo(0, y);
}

function MyEventsPage() {
  const { confirm, ConfirmDialog } = useConfirmDialog();
  const [events, setEvents] = useState<OrganizerEvent[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const merchCountsAll = useMerchPending();
  const totalMerchPending = Object.values(merchCountsAll).reduce((sum, n) => sum + n, 0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    apiFetch<OrganizerEventsResponse>("/api/organizers/events")
      .then((res) => {
        if (!cancelled) setEvents(res.events || []);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Put the dashboard back where the organizer left it, once the cards exist.
  useEffect(() => {
    if (loading || !events || events.length === 0) return;
    const y = takeSavedScroll(events[0]?._id);
    if (y === null) return;
    requestAnimationFrame(() => requestAnimationFrame(() => applyScroll(y)));
  }, [loading, events]);

  async function handleUnpublish(id: string) {
    const ok = await confirm({
      title: "Unpublish this event?",
      description: "It will be hidden from the public.",
      confirmLabel: "Unpublish",
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/events/${id}/unpublish`, { method: "PATCH" });
      toast.success("Event unpublished.");
      setEvents((prev) => prev ? prev.map((e) => e._id === id ? { ...e, status: "draft" } : e) : prev);
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed to unpublish.");
    }
  }

    async function handlePublish(id: string) {
    try {
      await apiFetch(`/api/events/${id}/publish`, { method: "PATCH" });
      void refreshFreeTier();
      toast.success("Event published.");
      setEvents((prev) => prev ? prev.map((e) => e._id === id ? { ...e, status: "published" } : e) : prev);
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed to publish.");
    }
  }
 async function handleToggleRegistration(id: string, closed: boolean) {
    if (closed) {
      const ok = await confirm({
        title: "Close registration?",
        description:
          "New applicants and buyers will be blocked. Existing tickets, orders and applications stay untouched, and already-approved applicants can still complete their purchase.",
        confirmLabel: "Close registration",
      });
      if (!ok) return;
    }
    try {
      await apiFetch(`/api/events/${id}/registration`, {
        method: "PATCH",
        body: JSON.stringify({ closed }),
      });
      toast.success(closed ? "Registration closed." : "Registration reopened.");
      setEvents((prev) =>
        prev ? prev.map((e) => (e._id === id ? { ...e, registrationClosed: closed } : e)) : prev,
      );
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed to update registration.");
    }
  }

  async function handleDelete(id: string) {
    const ok = await confirm({
      title: "Permanently delete this event?",
      description: "This cannot be undone.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/events/${id}`, { method: "DELETE" });
      toast.success("Event deleted.");
      setEvents((prev) => prev ? prev.filter((e) => e._id !== id) : prev);
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed to delete.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl text-ink sm:text-4xl">My Events</h1>
        <Button asChild>
          <Link to="/organizer/create" className="gap-2">
            <Plus className="h-4 w-4" /> Create Event
          </Link>
        </Button>
      </div>

      {totalMerchPending > 0 && (
        <div className="rounded-xl border border-brand-purple/30 bg-brand-purple/5 px-4 py-3 text-sm text-ink">
          You have <span className="font-semibold">{totalMerchPending}</span> shop order
          {totalMerchPending === 1 ? "" : "s"} waiting to be picked up or shipped. Open the
          "Orders" chip on the event card to handle {totalMerchPending === 1 ? "it" : "them"}.
        </div>
      )}

      {loading && (
        <div className="grid gap-5 md:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-border-warm bg-surface p-8 text-center text-sm text-muted-ink">
          We couldn't load your events. Please try again.
        </div>
      )}

      {!loading && !error && events && events.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-border-warm bg-surface px-6 py-16 text-center">
          <Calendar className="h-10 w-10 text-muted-ink" strokeWidth={1.5} />
          <p className="font-display text-2xl text-ink">No events yet</p>
          <p className="max-w-sm text-sm text-muted-ink">
            Create your first event to start selling tickets.
          </p>
          <Button asChild className="mt-2">
            <Link to="/organizer/create" className="gap-2">
              <Plus className="h-4 w-4" /> Create Event
            </Link>
          </Button>
        </div>
      )}

      {!loading && !error && events && events.length > 0 && (
        <div
          className="grid gap-5 md:grid-cols-2"
          onClickCapture={(e) => {
            if ((e.target as HTMLElement).closest("a")) saveMyEventsScroll(events[0]?._id);
          }}
        >
          {events.map((ev) => (
           <OrganizerEventCard
              key={ev._id}
              event={ev}
              onPublish={handlePublish}
              onUnpublish={handleUnpublish}
              onToggleRegistration={handleToggleRegistration}
              onDelete={handleDelete}
            />
          ))}
               </div>
      )}
      {ConfirmDialog}
    </div>
  );
}
function OrganizerEventCard({
  event,
  onPublish,
  onUnpublish,
  onToggleRegistration,
  onDelete,
}: {
  event: OrganizerEvent;
  onPublish: (id: string) => void;
  onUnpublish: (id: string) => void;
  onToggleRegistration: (id: string, closed: boolean) => void;
  onDelete: (id: string) => void;
}) {
  const stats = event.stats ?? {};
  const sold = stats.totalTicketsSold ?? 0;
  const claimed = event.invitation?.claimedCount ?? 0;
  const freeTier = useFreeTier();
  const merchCounts = useMerchPending();
  const merchPending = merchCounts[event._id] ?? 0;
  const canPublishFree =
    !!freeTier?.enabled &&
    freeTier.eventsRemaining > 0 &&
    event.eventType === "invitation" &&
    !event.bulkTicketing &&
    event.status !== "published" &&
    (event.invitation?.totalCapacity ?? 0) <= 0;
  const revenue = Math.round((stats.totalRevenue ?? 0) / 100);
  const isPaid = event.eventType === "paid";
  const isPublished = event.status === "published";
  const canPublish =
    !isPublished && (isPaid || (event.invitation?.totalCapacity ?? 0) > 0 || canPublishFree);
  const needsPackage =
    !isPublished && !isPaid && (event.invitation?.totalCapacity ?? 0) <= 0 && !canPublishFree;
  const quickActionClass =
    "group relative flex flex-col items-center gap-1.5 rounded-xl border border-transparent px-1 py-2.5 transition-colors hover:border-[--hairline] hover:bg-purple-050/60 hover:text-brand-purple";
  const quickActionLabelClass =
    "text-[11px] font-medium leading-none text-charcoal transition-colors group-hover:text-brand-purple";

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-sm">
          <Link
        to="/events/$id"
        params={{ id: event.slug ?? event._id }}
className="relative aspect-video w-full bg-muted block"      >
        {event.coverImage ? (
          <img
            src={event.coverImage}
            alt={event.title}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-ink/10 to-ink/5 font-display text-lg text-ink/30">
            Event Cover
          </div>
        )}
        <span
          className={cn(
            "absolute right-3 top-3 rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-white shadow-sm",
            isPublished ? "bg-sage" : "bg-muted-ink",
          )}
        >
          {isPublished ? "Published" : "Draft"}
        </span>
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-5">
       <Link to="/events/$id" params={{ id: event.slug ?? event._id }}>
          <h3 className="font-display text-lg font-semibold leading-tight text-ink hover:underline">
            {event.title}
          </h3>
        </Link>
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-ink">
          {formatEventDate(event.startDate)}
        </p>
        <p className="truncate text-sm text-muted-ink">
          {[event.venue?.name, event.venue?.city].filter(Boolean).join(", ")}
        </p>

        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border-warm pt-3 text-sm font-semibold text-ink">
          <div>
            <p className="text-xs font-normal text-muted-ink">{isPaid ? "Sold" : event.bulkTicketing ? "Tickets issued" : "Claimed"}

            </p>
            <p>{isPaid ? sold : claimed}</p>
          </div>
          <div>
            <p className="text-xs font-normal text-muted-ink">Revenue</p>
            <p>{naira(revenue)}</p>
          </div>
          <div>
            <p className="text-xs font-normal text-muted-ink">Type</p>
            <span
              className={cn(
                "inline-block rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-white",
                isPaid ? "bg-brand-purple" : "bg-sage",
              )}
            >
              {isPaid ? "Paid" : "Invitation"}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-1 border-t border-border-warm pt-3">
          <Link
            to="/organizer/events/$id/analytics"
            params={{ id: event._id }}
            className={quickActionClass}
          >
            <BarChart3
              className="h-4 w-4 text-muted-ink transition-colors group-hover:text-brand-purple"
              strokeWidth={1.75}
            />
            <span className={quickActionLabelClass}>Analytics</span>
          </Link>
          <Link
            to="/organizer/events/$id/attendees"
            params={{ id: event._id }}
            className={quickActionClass}
          >
            <Users
              className="h-4 w-4 text-muted-ink transition-colors group-hover:text-brand-purple"
              strokeWidth={1.75}
            />
            <span className={quickActionLabelClass}>Attendees</span>
          </Link>
          <Link
            to="/organizer/events/$id/sponsors"
            params={{ id: event._id }}
            className={quickActionClass}
          >
            <Megaphone
              className="h-4 w-4 text-muted-ink transition-colors group-hover:text-brand-purple"
              strokeWidth={1.75}
            />
            <span className={quickActionLabelClass}>Sponsors</span>
          </Link>
          {event.merchEnabled && (
            <Link
              to="/organizer/events/$id/merch-orders"
              params={{ id: event._id }}
              className={quickActionClass}
            >
              <ShoppingBag
                className="h-4 w-4 text-muted-ink transition-colors group-hover:text-brand-purple"
                strokeWidth={1.75}
              />
              <span className={quickActionLabelClass}>Orders</span>
              {merchPending > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-purple px-1 font-mono text-[9px] font-semibold text-white">
                  {merchPending}
                </span>
              )}
            </Link>
          )}
          {event.applicationRequired && (
            <Link
              to="/organizer/events/$id/applications"
              params={{ id: event._id }}
              className={quickActionClass}
            >
              <ClipboardList
                className="h-4 w-4 text-muted-ink transition-colors group-hover:text-brand-purple"
                strokeWidth={1.75}
              />
              <span className={quickActionLabelClass}>Applications</span>
            </Link>
          )}
          {event.checkInMode === "multi-day" && (
            <Link
              to="/organizer/events/$id/attendance"
              params={{ id: event._id }}
              className={quickActionClass}
            >
              <CalendarCheck
                className="h-4 w-4 text-muted-ink transition-colors group-hover:text-brand-purple"
                strokeWidth={1.75}
              />
              <span className={quickActionLabelClass}>Attendance</span>
            </Link>
          )}
          {event.bulkTicketing && (
            <Link
              to="/organizer/events/$id/bulk-tickets"
              params={{ id: event._id }}
              className={quickActionClass}
            >
              <TicketIcon
                className="h-4 w-4 text-muted-ink transition-colors group-hover:text-brand-purple"
                strokeWidth={1.75}
              />
              <span className={quickActionLabelClass}>Bulk Tickets</span>
            </Link>
          )}
        </div>

        <div className="mt-3 flex items-center gap-2 border-t border-border-warm pt-3">
          {canPublish && (
            <Button
              variant="sage"
              size="sm"
              className="flex-1"
              onClick={() => onPublish(event._id)}
            >
              {canPublishFree ? "Publish (free)" : "Publish"}
            </Button>
          )}
          {needsPackage && (
            <Button asChild size="sm" className="flex-1">
              <Link to="/organizer/events/$id/package" params={{ id: event._id }} className="gap-2">
                <Package className="h-4 w-4" /> Buy Guest Package
              </Link>
            </Button>
          )}
          {isPublished && (
            <Button
              variant="outline"
              size="sm"
              className={cn(
                "flex-1",
                event.registrationClosed
                  ? "border-sage/40 text-sage hover:bg-sage/5"
                  : "border-amber-300 text-amber-700 hover:bg-amber-50",
              )}
              onClick={() => onToggleRegistration(event._id, !event.registrationClosed)}
            >
              {event.registrationClosed ? "Reopen Registration" : "Close Registration"}
            </Button>
          )}
          {(sold === 0 || isPublished) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="More actions"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[--hairline-strong] text-charcoal transition-colors hover:border-brand-purple hover:bg-purple-050 hover:text-brand-purple"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {sold === 0 && (
                  <DropdownMenuItem asChild>
                    <Link to="/organizer/events/$id/edit" params={{ id: event._id }} className="gap-2">
                      <Pencil className="h-4 w-4" /> Edit event
                    </Link>
                  </DropdownMenuItem>
                )}
                {isPublished && (
                  <DropdownMenuItem onClick={() => onUnpublish(event._id)} className="gap-2">
                    <EyeOff className="h-4 w-4" /> Unpublish
                  </DropdownMenuItem>
                )}
                {sold === 0 && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => onDelete(event._id)}
                      className="gap-2 text-ember focus:bg-ember/5 focus:text-ember"
                    >
                      <Trash2 className="h-4 w-4" /> Delete event
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        {canPublishFree && freeTier && (
          <p className="mt-2 text-[11px] leading-relaxed text-muted-ink">
            Free tier: publishing uses 1 of your {freeTier.eventsAllowed} free events (
            {freeTier.eventsRemaining} left) and includes {freeTier.guestsPerEvent} guests.
          </p>
        )}
      </div>
    </article>
  );
}

function SkeletonCard() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border-warm bg-surface">
      <div className="aspect-[16/9] w-full animate-pulse bg-muted" />
      <div className="space-y-2 p-5">
        <div className="h-5 w-2/3 animate-pulse rounded bg-muted" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
        <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
        <div className="mt-4 h-10 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
