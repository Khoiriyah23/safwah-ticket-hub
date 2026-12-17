import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Copy, Video } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";

type Seat = {
  seatIndex: number;
  accessCode: string;
  status: "unclaimed" | "claimed" | "revoked";
  intendedEmail: string | null;
  holderName: string | null;
  holderEmail: string | null;
};

type Props = {
  ticketCode: string;
  eventId: string;
  // Lets the ticket page swap the "present this QR" caption for online events.
  onDetected?: (isOnline: boolean) => void;
};

/**
 * Renders nothing for physical tickets. An online ticket has one admission row
 * per seat, so a "Group of 5" shows five codes here — the buyer keeps one and
 * hands the rest out.
 */
export function OnlineSeats({ ticketCode, eventId, onDetected }: Props) {
  const [seats, setSeats] = useState<Seat[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ seats: Seat[] }>(`/api/live/seats/${ticketCode}`)
      .then((res) => {
        if (cancelled) return;
        setSeats(res.seats);
        onDetected?.(res.seats.length > 0);
      })
      .catch(() => {
        // Physical ticket, or not ours. Nothing to show either way.
        if (!cancelled) onDetected?.(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ticketCode, onDetected]);

  if (seats.length === 0) return null;

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Code copied");
    } catch {
      toast.error("Couldn't copy");
    }
  };

  return (
    <div className="mt-6 rounded-xl border p-4">
      <div className="flex items-center gap-2">
        <Video className="h-4 w-4" />
        <h2 className="font-semibold">Online event</h2>
      </div>

      <p className="mt-1 text-sm text-muted-foreground">
        {seats.length === 1
          ? "Your access code admits one person."
          : `${seats.length} access codes, one person each. Share the extras with your group.`}
      </p>

      <ul className="mt-3 space-y-2">
        {seats.map((seat) => (
          <li
            key={seat.seatIndex}
            className="flex items-center justify-between gap-3 rounded-lg bg-muted px-3 py-2"
          >
            <div className="min-w-0">
              <p className="font-mono text-sm tracking-widest">{seat.accessCode}</p>
              <p className="truncate text-xs text-muted-foreground">
                {seat.status === "claimed"
                  ? `In use by ${seat.holderName ?? seat.holderEmail}`
                  : seat.intendedEmail
                    ? `Reserved for ${seat.intendedEmail}`
                    : "Not used yet"}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => copy(seat.accessCode)}>
              <Copy className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ul>

      <Button
        className="mt-4 w-full"
        onClick={() => navigate({ to: "/live/$slug", params: { slug: eventId } })}
      >
        Join meeting
      </Button>
    </div>
  );
}
