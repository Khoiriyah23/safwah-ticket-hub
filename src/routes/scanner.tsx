import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RequireAuth } from "@/components/RequireAuth";
import { apiFetch } from "@/lib/api";

export const Route = createFileRoute("/scanner")({
  head: () => ({ meta: [{ title: "Scan Tickets · Safwah" }] }),
  // No role restriction on purpose: access comes from being assigned to an
  // event, not from a global role. The server only returns events the signed-in
  // user is assigned to and that are still active.
  component: () => (
    <RequireAuth>
      <ScanTicketsPage />
    </RequireAuth>
  ),
});

type ScanEvent = {
  _id: string;
  title: string;
  startDate?: string;
  endDate?: string;
  isOnline?: boolean;
  venue?: { name?: string; city?: string };
};

function formatWhen(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });
}

function ScanTicketsPage() {
  const [events, setEvents] = useState<ScanEvent[] | null>(null);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError(false);
    apiFetch<{ events?: ScanEvent[] }>("/api/organizers/scanning/events")
      .then((res) => {
        if (!cancelled) setEvents(res.events ?? []);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl text-ink">Scan Tickets</h1>
      <p className="mt-1 text-sm text-muted-ink">
        Events you have been added to scan. An event stays here until it has ended.
      </p>

      {error ? (
        <div className="mt-8 rounded-2xl border border-border-warm bg-surface p-6 text-center">
          <p className="text-sm text-ink">We couldn't load your events.</p>
          <Button className="mt-4" variant="outline" onClick={() => setReload((n) => n + 1)}>
            Try again
          </Button>
        </div>
      ) : events === null ? (
        <p className="mt-8 text-sm text-muted-ink">Loading…</p>
      ) : events.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-border-warm bg-surface p-8 text-center">
          <ScanLine className="mx-auto h-10 w-10 text-muted-ink" strokeWidth={1.5} />
          <p className="mt-3 font-display text-xl text-ink">No events to scan right now</p>
          <p className="mt-1 text-sm text-muted-ink">
            When an organizer adds you as a scanner, the event will show up here.
          </p>
        </div>
      ) : (
        <ul className="mt-8 flex flex-col gap-3">
          {events.map((ev) => {
            const where = ev.isOnline
              ? "Online"
              : [ev.venue?.name, ev.venue?.city].filter(Boolean).join(", ");
            return (
              <li
                key={ev._id}
                className="flex flex-col gap-3 rounded-2xl border border-border-warm bg-surface p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-display text-lg text-ink">{ev.title}</p>
                  <p className="mt-0.5 text-sm text-muted-ink">{formatWhen(ev.startDate)}</p>
                  {where && <p className="text-sm text-muted-ink">{where}</p>}
                </div>
                <Button asChild>
                  <Link to="/organizer/scan/$eventId" params={{ eventId: ev._id }}>
                    Open scanner
                  </Link>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
