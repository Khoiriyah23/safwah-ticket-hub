import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiFetch, formatEventDate, naira } from "@/lib/api";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { StatusBadge } from "@/components/StatusBadge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/events")({
  head: () => ({ meta: [{ title: "Events · Admin · Safwah" }] }),
  component: AdminEventsPage,
});

type AdminEvent = {
  _id: string;
  title: string;
  eventType: "paid" | "invitation";
  status: "published" | "draft";
  isFeatured: boolean;
  startDate: string;
  category: string;
  stats: { totalTicketsSold: number; totalRevenue: number };
  organizer: { fullName: string; email: string };
  venue: { city: string };
};

function AdminEventsPage() {
  const { confirm, ConfirmDialog } = useConfirmDialog();
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [totalPages, setTotalPages] = useState(1);

  // Search as you type, after a short pause
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);

  // Any filter change goes back to the first page
  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, statusFilter, pageSize]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(pageSize) });
        if (statusFilter) params.set("status", statusFilter);
        if (debouncedQuery) params.set("search", debouncedQuery);
        const res = await apiFetch<{ events: AdminEvent[]; total: number; totalPages: number }>(
          `/api/admin/events?${params.toString()}`,
        );
        if (cancelled) return;
        setEvents(res.events);
        setTotal(res.total);
        setTotalPages(Math.max(1, res.totalPages ?? 1));
      } catch {
        if (!cancelled) toast.error("Failed to load events.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [page, pageSize, statusFilter, debouncedQuery]);

  async function handleDeleteEvent(id: string, title: string, revenue: number) {
    const revenueWarning =
      revenue > 0
        ? `\n\nThis event has ₦${revenue.toLocaleString()} in recorded revenue. Deleting it will remove the event and its tickets, but paid order/transaction records are kept for your financial history.`
        : "";
    const ok = await confirm({
      title: `Permanently delete "${title}"?`,
      description: `This cannot be undone.${revenueWarning}`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/admin/events/${id}`, { method: "DELETE" });
      toast.success("Event deleted.");
      setEvents((prev) => prev.filter((e) => e._id !== id));
      setTotal((prev) => prev - 1);
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed to delete event.");
    }
  }

  async function handleToggleStatus(id: string, currentStatus: string) {
    const nextStatus = currentStatus === "published" ? "draft" : "published";
    if (nextStatus === "draft") {
      const ok = await confirm({
        title: "Move this event to draft?",
        description: "It will disappear from Browse Events until republished.",
        confirmLabel: "Archive",
      });
      if (!ok) return;
    }
    try {
      await apiFetch(`/api/admin/events/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(nextStatus === "draft" ? "Event archived (draft)." : "Event published.");
      setEvents((prev) =>
        prev.map((e) => (e._id === id ? { ...e, status: nextStatus as AdminEvent["status"] } : e)),
      );
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed to update status.");
    }
  }

  async function handleToggleFeature(id: string) {
    try {
      const res = await apiFetch<{ isFeatured: boolean }>(`/api/admin/events/${id}/feature`, {
        method: "PATCH",
      });
      toast.success(res.isFeatured ? "Event featured." : "Event unfeatured.");
      setEvents((prev) =>
        prev.map((e) => (e._id === id ? { ...e, isFeatured: res.isFeatured } : e)),
      );
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl text-ink">All Events</h1>
        <p className="mt-1 text-sm text-muted-ink">
          {total.toLocaleString()} {debouncedQuery || statusFilter ? "matching" : "total"} events
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink" />
          <Input
            placeholder="Search by event or organizer"
            value={query}
            className="pl-9"
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {["", "published", "draft"].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-medium capitalize transition-colors",
              statusFilter === s
                ? "border-ink bg-ink text-paper"
                : "border-border-warm text-muted-ink hover:border-ink hover:text-ink",
            )}
          >
            {s || "All"}
          </button>
        ))}
      </div>

      {/* Table */}
      {loading && events.length === 0 ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-border-warm" />
          ))}
        </div>
      ) : (
        <div
          className={cn(
            "overflow-hidden rounded-2xl border border-[--hairline] bg-surface shadow-sm transition-opacity",
            loading && "opacity-60",
          )}
        >
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-navy-050 text-left">
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Event
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Organizer
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Status
                </th>
                <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Sold
                </th>
                <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Revenue
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {!loading && events.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted-ink">
                    No events match your search.
                  </td>
                </tr>
              )}
              {events.map((event) => (
                <tr
                  key={event._id}
                  className="h-[52px] border-b border-[--hairline] last:border-0 hover:bg-navy-025"
                >
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{event.title}</p>
                    <p className="font-mono text-[10px] uppercase text-muted-ink">
                      {formatEventDate(event.startDate)} · {event.venue?.city}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-ink">{event.organizer?.fullName}</p>
                    <p className="text-xs text-muted-ink">{event.organizer?.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={event.status} />
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-ink [font-variant-numeric:tabular-nums]">
                    {event.stats?.totalTicketsSold ?? 0}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-ink [font-variant-numeric:tabular-nums]">
                    {naira(Math.round((event.stats?.totalRevenue ?? 0) / 100))}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleToggleFeature(event._id)}
                        className={cn(
                          event.isFeatured
                            ? "border-amber-300 text-amber-700"
                            : "border-border-warm text-muted-ink",
                        )}
                      >
                        {event.isFeatured ? "Unfeature" : "Feature"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleToggleStatus(event._id, event.status)}
                        className={cn(
                          event.status === "published"
                            ? "border-border-warm text-muted-ink"
                            : "border-sage/30 text-sage",
                        )}
                      >
                        {event.status === "published" ? "Archive" : "Publish"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-ember/30 text-ember hover:bg-ember/5"
                        onClick={() =>
                          handleDeleteEvent(event._id, event.title, event.stats?.totalRevenue ?? 0)
                        }
                      >
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-ink">
          <p>
            Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of{" "}
            {total.toLocaleString()}
          </p>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2">
              Rows
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="rounded-lg border border-border-warm bg-surface px-2 py-1 text-ink"
              >
                {[25, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </Button>
            <span>
              Page {page} of {totalPages}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
      {ConfirmDialog}
    </div>
  );
}
