import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { apiFetch, type OrganizerEventsResponse } from "@/lib/api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/organizer/events/$id/attendance")({
  head: () => ({ meta: [{ title: "Attendance · Safwah" }] }),
  component: AttendancePage,
});

type AttendanceRecord = {
  _id: string;
  checkInDay: string;
  checkedInAt: string;
  ticket: {
    ticketCode: string;
    buyerSnapshot?: { fullName?: string; email?: string };
    tierSnapshot?: { name?: string };
  };
};

function formatDay(day: string) {
  const d = new Date(`${day}T00:00:00`);
  if (isNaN(d.getTime())) return day;
  return d.toLocaleDateString("en-US", { weekday: "short", day: "2-digit", month: "short" });
}

function AttendancePage() {
  const { id } = Route.useParams();
  const [dailyCounts, setDailyCounts] = useState<Record<string, number>>({});
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [eventTitle, setEventTitle] = useState("Event");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(false);
    Promise.all([
      apiFetch<{ success: boolean; dailyCounts: Record<string, number>; records: AttendanceRecord[] }>(
        `/api/organizers/events/${id}/attendance`,
      ),
      apiFetch<OrganizerEventsResponse>("/api/organizers/events").catch(() => null),
    ])
      .then(([res, evs]) => {
        setDailyCounts(res.dailyCounts);
        setRecords(res.records);
        const days = Object.keys(res.dailyCounts).sort();
        if (days.length > 0) setSelectedDay(days[days.length - 1]);
        const match = evs?.events?.find((e) => e._id === id);
        if (match) setEventTitle(match.title);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [id]);

  const days = Object.keys(dailyCounts).sort();
  const dayRecords = selectedDay ? records.filter((r) => r.checkInDay === selectedDay) : [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          to="/organizer"
          className="inline-flex items-center gap-1 text-sm text-muted-ink hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" /> My Events
        </Link>
      </div>

      <div>
        <h1 className="font-display text-3xl text-ink sm:text-4xl">{eventTitle}</h1>
        <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted-ink">
          Daily attendance
        </p>
      </div>

      {loading && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          Loading attendance…
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          Couldn't load attendance.
        </div>
      )}

      {!loading && !error && (
        <>
          {days.length === 0 ? (
            <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
              No check-ins recorded yet.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {days.map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      selectedDay === day
                        ? "border-ink bg-ink text-paper"
                        : "border-border-warm text-ink hover:border-ink",
                    )}
                  >
                    {formatDay(day)} ({dailyCounts[day]})
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-3">
                {dayRecords.map((r) => (
                  <div
                    key={r._id}
                    className="flex items-center justify-between rounded-xl border border-border-warm bg-surface p-4"
                  >
                    <div>
                      <p className="font-medium text-ink">
                        {r.ticket.buyerSnapshot?.fullName ?? "—"}
                      </p>
                      <p className="text-sm text-muted-ink">
                        {r.ticket.buyerSnapshot?.email ?? ""} · {r.ticket.tierSnapshot?.name ?? ""}
                      </p>
                    </div>
                    <p className="font-mono text-xs text-muted-ink">
                      {new Date(r.checkedInAt).toLocaleTimeString("en-US", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                ))}
                {dayRecords.length === 0 && (
                  <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
                    No check-ins for this day.
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}