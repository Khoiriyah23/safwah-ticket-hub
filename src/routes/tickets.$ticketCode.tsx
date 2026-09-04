import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { apiFetch, formatEventDate, type ApiTicket, type TicketDetailResponse } from "@/lib/api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/tickets/$ticketCode")({
  head: () => ({ meta: [{ title: "Ticket · Safwah" }] }),
  component: () => (
    <RequireAuth>
      <TicketDetailPage />
    </RequireAuth>
  ),
});

function TicketDetailPage() {
  const { ticketCode } = Route.useParams();
  const [ticket, setTicket] = useState<ApiTicket | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    apiFetch<TicketDetailResponse>(`/api/tickets/${ticketCode}`)
      .then((res) => {
        if (cancelled) return;
        setTicket(res.ticket);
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
  }, [ticketCode]);

  async function handleShare() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: "My Safwah Ticket", url });
        return;
      } catch {
        // fall through to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Copied!");
    } catch {
      toast.error("Could not copy link");
    }
  }

  async function handleSave() {
  const card = document.getElementById("ticket-card");
  if (!card) return;
  try {
const { default: html2canvas } = await import("html2canvas-pro");    const canvas = await html2canvas(card, { useCORS: true, scale: 2 });

    canvas.toBlob(async (blob) => {
      if (!blob) {
        toast.error("Could not save image");
        return;
      }
      const file = new File([blob], `safwah-ticket-${ticketCode}.png`, { type: "image/png" });

      // Mobile: the native Share Sheet (with file support) is the reliable
      // way to let someone save an image to their Photos/Downloads — a
      // plain download link often just displays the image instead on
      // Android/iOS rather than actually saving it.
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: "My Safwah Ticket" });
          return;
        } catch {
          // User cancelled the share sheet, or it failed — fall through
          // to the desktop download path below instead of leaving them stuck.
        }
      }

      // Desktop fallback: trigger a real file download via a Blob URL
      // (more reliable across browsers than a data: URI href).
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.download = `safwah-ticket-${ticketCode}.png`;
      link.href = url;
      link.click();
      URL.revokeObjectURL(url);
    }, "image/png");
 } catch (err) {
  console.error(err);
  toast.error(`Could not save image: ${err instanceof Error ? err.message : String(err)}`);
}
}

  return (
    <div className="mx-auto max-w-[480px] px-4 py-6 sm:py-10">
      <Link
        to="/my-tickets"
        className="inline-flex items-center gap-1 text-sm text-muted-ink hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> My Tickets
      </Link>

      <div className="mt-4">
        {loading && <TicketSkeleton />}

        {!loading && error && (
          <div className="rounded-2xl border border-border-warm bg-surface p-8 text-center">
            <p className="font-display text-2xl text-ink">Ticket not found</p>
            <p className="mt-2 text-sm text-muted-ink">
              This ticket may have been transferred or doesn't belong to your account.
            </p>
            <Button asChild className="mt-6">
              <Link to="/my-tickets">My Tickets</Link>
            </Button>
          </div>
        )}

        {!loading && !error && ticket && (
          <>
            <TicketStub ref={cardRef} ticket={ticket} />

            <div className="mt-4 grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={handleSave}>
                Save to Photos
              </Button>
              <Button variant="outline" onClick={handleShare}>
                Share
              </Button>
            </div>

            <p className="mt-6 text-center text-xs text-muted-ink">
              Present this QR code at the event entrance for scanning.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function TicketStub({
  ticket,
  ref,
}: {
  ticket: ApiTicket;
  ref: React.RefObject<HTMLDivElement | null>;
}) {
  const { eventSnapshot: ev, tierSnapshot: tier, buyerSnapshot: buyer } = ticket;
  const isCheckedIn = !!ticket.isCheckedIn;
  const statusLabel = isCheckedIn
    ? "Used"
    : ticket.status === "active"
      ? "Active"
      : ticket.status;

  return (
    <div
      ref={ref}
      id="ticket-card"
      className="overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-sm"
    >
      {/* Top — event info */}
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
        {ev.coverImage ? (
          <img src={ev.coverImage} alt={ev.title} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-ink/10 to-ink/5 font-display text-2xl text-ink/30">
            Event Image
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 px-5 pt-4 pb-5">
        <h1 className="font-display text-2xl font-semibold leading-tight text-ink">
          {ev.title}
        </h1>
        <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
          {formatEventDate(ev.startDate)}
        </p>
        <p className="text-sm text-muted-ink">
          {[ev.venueName, ev.city].filter(Boolean).join(", ")}
        </p>
        <div className="mt-1">
          <span className="inline-block rounded-full bg-ink px-3 py-1 text-xs font-medium text-paper">
            {tier?.name}
          </span>
        </div>
      </div>

      {/* Perforation */}
      <div className="relative h-4">
        <span
          aria-hidden
          className="absolute -left-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full bg-paper"
        />
        <span
          aria-hidden
          className="absolute -right-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full bg-paper"
        />
        <div
          aria-hidden
          className="absolute left-4 right-4 top-1/2 border-t border-dashed border-border-warm"
        />
      </div>

      {/* Bottom — QR + details */}
      <div className="flex flex-col items-center gap-3 px-5 pt-4 pb-6">
        {ticket.qrCodeUrl ? (
          <img
            src={ticket.qrCodeUrl}
            alt="Ticket QR code"
            width={220}
            height={220}
            className="h-[220px] w-[220px] rounded-lg bg-white object-contain p-2"
          />
        ) : (
          <div className="flex h-[220px] w-[220px] items-center justify-center rounded-lg bg-muted font-mono text-xs text-muted-ink">
            QR unavailable
          </div>
        )}
        <p className="break-all text-center font-mono text-[11px] uppercase text-muted-ink">
          {ticket.ticketCode}
        </p>

        <div className="mt-3 grid w-full grid-cols-2 gap-4">
          <InfoCell label="Ticket Type" value={tier?.name ?? "—"} />
          <InfoCell
            label="Status"
            value={statusLabel}
            valueClass={isCheckedIn ? "text-sage" : "text-muted-ink"}
          />
          <InfoCell label="Attendee" value={buyer?.fullName ?? "—"} />
          <InfoCell
            label="Check-in"
            value={isCheckedIn ? "Scanned ✓" : "Not yet"}
            valueClass={isCheckedIn ? "text-sage" : "text-muted-ink"}
          />
        </div>
      </div>
    </div>
  );
}

function InfoCell({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div>
      <p className="text-xs text-muted-ink">{label}</p>
      <p className={cn("mt-0.5 text-sm font-semibold text-ink", valueClass)}>{value}</p>
    </div>
  );
}

function TicketSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border-warm bg-surface">
      <div className="aspect-[16/9] w-full animate-pulse bg-muted" />
      <div className="space-y-2 p-5">
        <div className="h-6 w-2/3 animate-pulse rounded bg-muted" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
        <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
      </div>
      <div className="flex justify-center p-5">
        <div className="h-[220px] w-[220px] animate-pulse rounded-lg bg-muted" />
      </div>
    </div>
  );
}
