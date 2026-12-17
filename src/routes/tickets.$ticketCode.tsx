import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { apiFetch, type ApiTicket, type TicketDetailResponse } from "@/lib/api";
import { BrandedTicket } from "@/components/BrandedTicket";
import { JoinGroupButton } from "@/components/JoinGroupButton";
import { OnlineSeats } from "@/components/OnlineSeats";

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
  const [isOnlineTicket, setIsOnlineTicket] = useState(false);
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

  async function handleSavePdf() {
    const card = document.getElementById("ticket-card");
    if (!card) return;
    try {
      const { default: html2canvas } = await import("html2canvas-pro");
      const { jsPDF } = await import("jspdf");
      const canvas = await html2canvas(card, { useCORS: true, scale: 2 });

      const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
      const imgW = 100;
      const imgH = (canvas.height / canvas.width) * imgW;
      const x = (210 - imgW) / 2;
      const px = canvas.getContext("2d")?.getImageData(2, 2, 1, 1).data;
      if (px) {
        pdf.setFillColor(px[0], px[1], px[2]);
        pdf.rect(0, 0, 210, 297, "F");
      }
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", x, 20, imgW, imgH);
      pdf.save(`safwah-ticket-${ticketCode}.pdf`);
    } catch (err) {
      console.error(err);
      toast.error(`Could not create PDF: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async function handleSave() {
    const card = document.getElementById("ticket-card");
    if (!card) return;
    try {
      const { default: html2canvas } = await import("html2canvas-pro");
      const canvas = await html2canvas(card, { useCORS: true, scale: 2 });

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
            <BrandedTicket ref={cardRef} ticket={ticket} />

            <div className="mt-4 grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={handleSave}>
                Save to Photos
              </Button>
              <Button variant="outline" onClick={handleShare}>
                Share
              </Button>
            </div>

            <Button variant="outline" className="mt-3 w-full" onClick={handleSavePdf}>
              Download PDF
            </Button>

            <JoinGroupButton ticketCode={ticketCode} />

            <OnlineSeats
              ticketCode={ticketCode}
              eventId={ticket.event}
              onDetected={setIsOnlineTicket}
            />

            <p className="mt-6 text-center text-xs text-muted-ink">
              {isOnlineTicket
                ? "Use an access code above to join the meeting. Each code admits one person."
                : "Present this QR code at the event entrance for scanning."}
            </p>
          </>
        )}
      </div>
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
