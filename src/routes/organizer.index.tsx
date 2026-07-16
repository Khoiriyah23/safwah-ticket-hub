import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Calendar, Plus } from "lucide-react";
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

export const Route = createFileRoute("/organizer/")({
  head: () => ({ meta: [{ title: "My Events · Safwah" }] }),
  component: MyEventsPage,
});

function MyEventsPage() {
  const [events, setEvents] = useState<OrganizerEvent[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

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

  async function handleUnpublish(id: string) {
    if (!confirm("Unpublish this event? It will be hidden from the public.")) return;
    try {
      await apiFetch(`/api/events/${id}/unpublish`, { method: "PATCH" });
      toast.success("Event unpublished.");
      setEvents((prev) => prev ? prev.map((e) => e._id === id ? { ...e, status: "draft" } : e) : prev);
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed to unpublish.");
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Permanently delete this event? This cannot be undone.")) return;
    try {
      await apiFetch(`/api/events/${id}`, { method: "DELETE" });
      toast.success("Event deleted.");
      setEvents((prev) => prev ? prev.filter((e) => e._id !== id) : prev);
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed to delete.");
    }
  }
}

function OrganizerEventCard({
  event,
  onUnpublish,
  onDelete,
}: {
  event: OrganizerEvent;
  onUnpublish: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const stats = event.stats ?? {};
  const sold = stats.totalTicketsSold ?? 0;
  const revenue = Math.round((stats.totalRevenue ?? 0) / 100);
  const isPaid = event.eventType === "paid";
  const isPublished = event.status === "published";

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-sm">
      <div className="relative aspect-[16/9] w-full bg-muted">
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
      </div>

      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="font-display text-lg font-semibold leading-tight text-ink">
          {event.title}
        </h3>
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-ink">
          {formatEventDate(event.startDate)}
        </p>
        <p className="truncate text-sm text-muted-ink">
          {[event.venue?.name, event.venue?.city].filter(Boolean).join(", ")}
        </p>

        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border-warm pt-3 text-sm font-semibold text-ink">
          <div>
            <p className="text-xs font-normal text-muted-ink">Sold</p>
            <p>{sold}</p>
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
                isPaid ? "bg-ember" : "bg-sage",
              )}
            >
              {isPaid ? "Paid" : "Invitation"}
            </span>
          </div>
        </div>

       <div className="mt-4 grid grid-cols-2 gap-2">
          <Button asChild variant="outline" size="sm">
            <Link
              to="/organizer/events/$id/analytics"
              params={{ id: event._id }}
            >
              Analytics
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link
              to="/organizer/events/$id/attendees"
              params={{ id: event._id }}
            >
              Attendees
            </Link>
          </Button>
          {isPublished && (
            <Button
              variant="outline"
              size="sm"
              className="border-amber-300 text-amber-700 hover:bg-amber-50"
              onClick={() => onUnpublish(event._id)}
            >
              Unpublish
            </Button>
          )}
          {sold === 0 && (
            <Button
              variant="outline"
              size="sm"
              className="border-ember/30 text-ember hover:bg-ember/5"
              onClick={() => onDelete(event._id)}
            >
              Delete
            </Button>
          )}
        </div>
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
