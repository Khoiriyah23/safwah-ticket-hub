import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Ticket as TicketIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RequireAuth } from "@/components/RequireAuth";
import { MyTicketCard } from "@/components/MyTicketCard";
import { apiFetch, type ApiTicket, type MyTicketsResponse } from "@/lib/api";

export const Route = createFileRoute("/my-tickets")({
  head: () => ({ meta: [{ title: "My Tickets · Safwah" }] }),
  component: () => (
    <RequireAuth>
      <MyTicketsPage />
    </RequireAuth>
  ),
});

type Tab = "all" | "upcoming" | "past";

function MyTicketsPage() {
  const [tickets, setTickets] = useState<ApiTicket[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("all");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiFetch<MyTicketsResponse>("/api/tickets/my-tickets")
      .then((res) => {
        if (cancelled) return;
        setTickets(res.tickets ?? []);
      })
      .catch(() => {
        if (cancelled) return;
        setError("Couldn't load your tickets");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const now = Date.now();
  const filtered = useMemo(() => {
    if (!tickets) return [];
    return tickets.filter((t) => {
      const start = t.eventSnapshot.startDate
        ? new Date(t.eventSnapshot.startDate).getTime()
        : 0;
      if (tab === "upcoming") return start >= now;
      if (tab === "past") return start > 0 && start < now;
      return true;
    });
  }, [tickets, tab, now]);

  const grouped = useMemo(() => {
    const map = new Map<string, { title: string; items: ApiTicket[] }>();
    for (const t of filtered) {
      const key = t.event || t.eventSnapshot.title;
      const entry = map.get(key) ?? { title: t.eventSnapshot.title, items: [] };
      entry.items.push(t);
      map.set(key, entry);
    }
    return Array.from(map.values());
  }, [filtered]);

  const totalCount = tickets?.length ?? 0;
  const uniqueEvents = new Set((tickets ?? []).map((t) => t.event)).size;

  return (
    <div className="mx-auto max-w-5xl overflow-x-hidden px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <header className="mb-6">
        <h1 className="font-display text-3xl font-semibold text-ink sm:text-4xl">
          My Tickets
        </h1>
        <p className="mt-1 text-sm text-muted-ink">
          {totalCount} {totalCount === 1 ? "ticket" : "tickets"} across {uniqueEvents}{" "}
          {uniqueEvents === 1 ? "event" : "events"}
        </p>
      </header>

      <div className="mb-6 flex gap-2">
        {(["all", "upcoming", "past"] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={
              "rounded-full px-4 py-1.5 text-sm font-medium capitalize transition-colors " +
              (tab === t
                ? "bg-ink text-paper"
                : "border border-border-warm bg-transparent text-charcoal hover:bg-ink/5")
            }
          >
            {t}
          </button>
        ))}
      </div>

      {loading && (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="flex h-36 animate-pulse overflow-hidden rounded-2xl border border-border-warm bg-surface"
            >
              <div className="w-[30%] bg-muted" />
              <div className="flex flex-1 flex-col gap-2 p-5">
                <div className="h-4 w-2/3 rounded bg-muted" />
                <div className="h-3 w-1/2 rounded bg-muted" />
                <div className="h-3 w-1/3 rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-border-warm bg-surface p-8 text-center">
          <p className="font-display text-xl text-ink">{error}</p>
          <Button className="mt-4" onClick={() => setReload((r) => r + 1)}>
            Try Again
          </Button>
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="flex flex-col items-center rounded-2xl border border-border-warm bg-surface p-12 text-center">
          <TicketIcon className="h-12 w-12 text-muted-ink/50" strokeWidth={1.25} />
          <p className="mt-4 font-display text-2xl text-ink">No tickets yet</p>
          <p className="mt-1 text-sm text-muted-ink">
            Browse upcoming events and grab your first ticket.
          </p>
          <Button asChild className="mt-6">
            <Link to="/events">Browse Events</Link>
          </Button>
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="space-y-8">
          {grouped.map((g) => (
            <section key={g.title}>
              <div className="mb-3 flex items-baseline justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-ink">
                  {g.title}
                </h2>
                <span className="text-xs text-muted-ink">
                  {g.items.length} {g.items.length === 1 ? "ticket" : "tickets"}
                </span>
              </div>
              <div className="space-y-3">
                {g.items.map((t) => (
                  <MyTicketCard key={t._id} ticket={t} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
