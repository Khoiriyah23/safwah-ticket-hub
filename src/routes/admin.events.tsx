import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiFetch, formatEventDate, naira } from "@/lib/api";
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
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [total, setTotal] = useState(0);

  useEffect(() => {
    fetchEvents();
  }, [statusFilter]);

  async function fetchEvents(search = "") {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      if (search) params.set("search", search);
      const res = await apiFetch<{ events: AdminEvent[]; total: number }>(
        `/api/admin/events?${params.toString()}`
      );
      setEvents(res.events);
      setTotal(res.total);
    } catch {
      toast.error("Failed to load events.");
    } finally {
      setLoading(false);
    }
  }

  async function handleToggleFeature(id: string) {
    try {
      const res = await apiFetch<{ isFeatured: boolean }>(
        `/api/admin/events/${id}/feature`,
        { method: "PATCH" }
      );
      toast.success(res.isFeatured ? "Event featured." : "Event unfeatured.");
      setEvents((prev) =>
        prev.map((e) => (e._id === id ? { ...e, isFeatured: res.isFeatured } : e))
      );
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl text-ink">All Events</h1>
        <p className="mt-1 text-sm text-muted-ink">{total} total events</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink" />
          <Input
            placeholder="Search events..."
            value={query}
            className="pl-9"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && fetchEvents(query)}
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
                : "border-border-warm text-muted-ink hover:border-ink hover:text-ink"
            )}
          >
            {s || "All"}
          </button>
        ))}
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-border-warm" />
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border-warm bg-surface">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border-warm text-left">
                <th className="px-4 py-3 font-medium text-muted-ink">Event</th>
                <th className="px-4 py-3 font-medium text-muted-ink">Organizer</th>
                <th className="px-4 py-3 font-medium text-muted-ink">Status</th>
                <th className="px-4 py-3 font-medium text-muted-ink">Sold</th>
                <th className="px-4 py-3 font-medium text-muted-ink">Revenue</th>
                <th className="px-4 py-3 font-medium text-muted-ink">Actions</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event._id} className="border-b border-border-warm last:border-0">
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
                    <span className={cn(
                      "rounded-full px-2 py-0.5 text-xs font-medium",
                      event.status === "published" ? "bg-sage/10 text-sage" : "bg-muted-ink/10 text-muted-ink"
                    )}>
                      {event.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink">
                    {event.stats?.totalTicketsSold ?? 0}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink">
                    {naira(Math.round((event.stats?.totalRevenue ?? 0) / 100))}
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleToggleFeature(event._id)}
                      className={cn(
                        event.isFeatured
                          ? "border-amber-300 text-amber-700"
                          : "border-border-warm text-muted-ink"
                      )}
                    >
                      {event.isFeatured ? "Unfeature" : "Feature"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}