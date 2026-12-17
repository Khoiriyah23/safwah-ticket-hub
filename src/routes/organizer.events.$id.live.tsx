import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";

export const Route = createFileRoute("/organizer/events/$id/live")({
  head: () => ({ meta: [{ title: "Live roster · Safwah" }] }),
  component: LiveRosterPage,
});

type RosterSeat = {
  admissionId: string;
  seatIndex: number;
  accessCode: string;
  status: "unclaimed" | "claimed" | "revoked";
  holderName: string | null;
  holderEmail: string | null;
  inMeeting: boolean;
  lastSeenAt: string | null;
  joinCount: number;
  joinDays: string[];
};

type RosterResponse = {
  success: boolean;
  meetingLink: string | null;
  total: number;
  inMeeting: number;
  claimed: number;
  seats: RosterSeat[];
};

const REFRESH_MS = 10_000;

function lastSeenLabel(iso: string | null) {
  if (!iso) return "Never joined";
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  return new Date(iso).toLocaleString("en-NG", { hour: "2-digit", minute: "2-digit" });
}

function LiveRosterPage() {
  const { id } = Route.useParams();
  const [data, setData] = useState<RosterResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [rotating, setRotating] = useState(false);
  const [rotateMsg, setRotateMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<RosterResponse>(`/api/live/roster/${id}`);
      setData(res);
      // Functional update so the 10s poll can't wipe what the organizer is
      // halfway through typing.
      setLink((current) => (current ? current : (res.meetingLink ?? "")));
      setError(null);
    } catch (e) {
      const err = e as { message?: string };
      setError(err.message ?? "Couldn't load the roster");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  const rotate = useCallback(async () => {
    setRotating(true);
    setRotateMsg(null);
    try {
      const res = await apiFetch<{ sessionsEnded: number }>(`/api/live/rotate/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ onlineLink: link.trim() }),
      });
      setRotateMsg(
        `Link updated. ${res.sessionsEnded} session${res.sessionsEnded === 1 ? "" : "s"} ended — attendees rejoin with one click.`,
      );
      void load();
    } catch (e) {
      const err = e as { message?: string };
      setRotateMsg(err.message ?? "Couldn't update the link");
    } finally {
      setRotating(false);
    }
  }, [id, link, load]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <Link to="/organizer" className="inline-flex items-center gap-2 text-sm text-muted-ink">
        <ArrowLeft className="h-4 w-4" />
        Back to dashboard
      </Link>

      <div className="mt-4 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Live roster</h1>
          <p className="mt-1 text-sm text-muted-ink">
            Everyone Safwah has admitted. Anyone in the meeting who isn't listed here got in another
            way — remove them from the meeting.
          </p>
        </div>
        <button
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-lg border border-border-warm px-3 py-2 text-sm"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      {loading && <p className="mt-6 text-sm text-muted-ink">Loading…</p>}
      {error && !loading && <p className="mt-6 text-sm text-destructive">{error}</p>}

      {data && !error && (
        <>
          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-lg border border-border-warm p-3">
              <p className="text-2xl font-semibold text-ink">{data.inMeeting}</p>
              <p className="text-xs text-muted-ink">In meeting now</p>
            </div>
            <div className="rounded-lg border border-border-warm p-3">
              <p className="text-2xl font-semibold text-ink">{data.claimed}</p>
              <p className="text-xs text-muted-ink">Seats claimed</p>
            </div>
            <div className="rounded-lg border border-border-warm p-3">
              <p className="text-2xl font-semibold text-ink">{data.total}</p>
              <p className="text-xs text-muted-ink">Seats issued</p>
            </div>
          </div>

          <div className="mt-6 rounded-lg border border-border-warm p-3">
            <p className="text-sm font-medium text-ink">Meeting link</p>
            <p className="mt-1 text-xs text-muted-ink">
              Attendees never see this. Changing it ends every live session and cuts off anyone who
              shared the old link — your attendees just click Join again.
            </p>
            <div className="mt-3 flex gap-2">
              <input
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://meet.google.com/..."
                className="min-w-0 flex-1 rounded-lg border border-border-warm px-3 py-2 text-sm"
              />
              <Button
                onClick={() => void rotate()}
                disabled={rotating || !link.trim() || link.trim() === data.meetingLink}
              >
                {rotating ? "Saving…" : "Update"}
              </Button>
            </div>
            {rotateMsg && <p className="mt-2 text-xs text-muted-ink">{rotateMsg}</p>}
          </div>

          <ul className="mt-6 space-y-2">
            {data.seats.map((seat) => (
              <li
                key={seat.admissionId}
                className="flex items-center justify-between gap-3 rounded-lg border border-border-warm p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        seat.inMeeting ? "bg-emerald-500" : "bg-muted-foreground/30"
                      }`}
                    />
                    <p className="truncate text-sm font-medium text-ink">
                      {seat.holderName ?? seat.holderEmail ?? "Unclaimed seat"}
                    </p>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-ink">
                    {seat.holderEmail ?? "No one has used this code yet"}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <p className="font-mono text-xs tracking-widest text-muted-ink">
                    {seat.accessCode}
                  </p>
                  <p className="text-xs text-muted-ink">
                    {seat.inMeeting ? "In meeting" : lastSeenLabel(seat.lastSeenAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          {data.seats.length === 0 && (
            <p className="mt-6 text-sm text-muted-ink">
              No seats issued yet. They appear here as soon as someone buys or claims a ticket.
            </p>
          )}
        </>
      )}
    </div>
  );
}
