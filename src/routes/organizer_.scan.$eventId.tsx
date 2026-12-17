import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { Html5Qrcode } from "html5-qrcode";
import { CheckCircle, XCircle, AlertTriangle, Camera, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";

export const Route = createFileRoute("/organizer_/scan/$eventId")({
  // No role restriction here on purpose: an existing account (e.g. role
  // "buyer") added as a scanner for this specific event is authorized via
  // an EventScanner record, not a global role change. The real check
  // happens server-side (scan-summary / check-in both check EventScanner
  // regardless of role) — see fetchAnalytics's 403 handling below.
  component: () => (
    <RequireAuth>
      <ScannerPage />
    </RequireAuth>
  ),
});

type OverlayState =
  | { type: "idle" }
  | { type: "loading" }
  | {
      type: "success";
      name: string;
      tier: string;
      event: string;
      groupSize: number;
      dayNumber?: number;
    }
  | {
      type: "already";
      checkedInAt: string | null;
      name?: string;
      tier?: string;
      event?: string;
      groupSize?: number;
      message?: string;
    }
  | { type: "error"; message: string };

type AnalyticsSummary = { checkedInCount: number; totalIssued: number };

const READER_ELEMENT_ID = "qr-reader";

function ScannerPage() {
  const { eventId } = Route.useParams();
  const [eventTitle, setEventTitle] = useState<string>("");
  const [overlay, setOverlay] = useState<OverlayState>({ type: "idle" });
  const [manualCode, setManualCode] = useState("");
  const [manualOpen, setManualOpen] = useState(false);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [cameraState, setCameraState] = useState<"idle" | "starting" | "running" | "error">("idle");
  const [cameraErrorMessage, setCameraErrorMessage] = useState("");
  const html5QrcodeRef = useRef<Html5Qrcode | null>(null);
  const processingRef = useRef(false);

  useEffect(() => {
    fetchAnalytics();

    // Clean up the camera stream if the user navigates away
    return () => {
      html5QrcodeRef.current
        ?.stop()
        .then(() => html5QrcodeRef.current?.clear())
        .catch(() => {});
    };
  }, [eventId]);

  const navigate = useNavigate();

  function fetchAnalytics() {
    // scan-summary, not the full analytics endpoint — this one is
    // accessible to authorized scanners too, and carries no revenue data
    apiFetch<{ event: { title: string }; summary: AnalyticsSummary }>(
      `/api/organizers/events/${eventId}/scan-summary`,
    )
      .then((d) => {
        setEventTitle(d.event.title);
        setAnalytics({
          checkedInCount: d.summary.checkedInCount,
          totalIssued: d.summary.totalIssued,
        });
      })
      .catch((err: { status?: number }) => {
        if (err.status === 403) {
          toast.error("You don't have scanner access for this event.");
          navigate({ to: "/" });
        }
        // Other errors (network hiccup, etc.) are left silent here as
        // before — the page just won't show the live counts.
      });
  }

  async function startScanning() {
    setCameraState("starting");
    setCameraErrorMessage("");

    const html5Qrcode = new Html5Qrcode(READER_ELEMENT_ID);
    html5QrcodeRef.current = html5Qrcode;

    try {
      await html5Qrcode.start(
        { facingMode: "environment" }, // rear camera on phones
        { fps: 10, qrbox: { width: 280, height: 280 } },
        (decodedText) => {
          if (processingRef.current) return;
          handleCheckIn(decodedText.trim());
        },
        () => {
          // Routine "no QR code found in this frame" — fires constantly
          // during normal scanning. Not an error, so we deliberately
          // ignore it here rather than treating it as a camera failure.
        },
      );
      setCameraState("running");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not access the camera. Please check your browser's camera permissions.";
      setCameraErrorMessage(message);
      setCameraState("error");
    }
  }

  async function handleCheckIn(ticketCode: string) {
    if (processingRef.current) return;
    processingRef.current = true;
    setOverlay({ type: "loading" });

    try {
      const res = await apiFetch<{
        success: boolean;
        ticket?: {
          buyer: { fullName: string };
          tier: string;
          groupSize: number;
          event: string;
          dayNumber?: number;
        };
      }>("/api/tickets/check-in", {
        method: "POST",
        body: JSON.stringify({ ticketCode, eventId }),
      });

      if (res.ticket) {
        setOverlay({
          type: "success",
          name: res.ticket.buyer?.fullName ?? "Guest",
          tier: res.ticket.tier ?? "",
          event: res.ticket.event ?? "",
          groupSize: res.ticket.groupSize ?? 1,
          dayNumber: res.ticket.dayNumber,
        });
      } else {
        setOverlay({ type: "already", checkedInAt: null });
      }
      fetchAnalytics();
    } catch (err) {
      const e = err as {
        message?: string;
        alreadyUsed?: boolean;
        checkedInAt?: string;
        buyer?: { fullName?: string };
        tier?: string;
        event?: string;
        groupSize?: number;
      };
      const msg = e?.message ?? "";
      if (e?.alreadyUsed || msg.toLowerCase().includes("already")) {
        setOverlay({
          type: "already",
          checkedInAt: e?.checkedInAt ?? null,
          name: e?.buyer?.fullName,
          tier: e?.tier,
          event: e?.event,
          groupSize: e?.groupSize,
          message: msg || undefined,
        });
      } else {
        setOverlay({ type: "error", message: msg || "Invalid ticket." });
      }
    }

    setTimeout(() => {
      setOverlay({ type: "idle" });
      processingRef.current = false;
    }, 3000);
  }

  function dismissOverlay() {
    setOverlay({ type: "idle" });
    processingRef.current = false;
  }

  async function handleManualSubmit() {
    if (!manualCode.trim()) return;
    setManualOpen(false);
    await handleCheckIn(manualCode.trim());
    setManualCode("");
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-ink text-paper">
      <div className="flex flex-col items-center px-4 pt-6 pb-2 text-center">
        <Link to="/organizer" className="self-start text-sm text-muted-ink hover:text-paper mb-4">
          ← Events
        </Link>
        <h1 className="font-display text-2xl font-bold text-paper">Check-in Scanner</h1>
        {eventTitle && <p className="mt-1 text-sm text-muted-ink">{eventTitle}</p>}
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-4 gap-6">
        {cameraState === "idle" && (
          <div className="flex flex-col items-center gap-3 text-center">
            <Camera className="h-12 w-12 text-muted-ink" />
            <p className="font-display text-lg text-paper">Ready to scan</p>
            <p className="text-sm text-muted-ink max-w-xs">
              Tap below to start the camera and begin checking in guests.
            </p>
            <Button
              onClick={startScanning}
              className="bg-brand-purple text-white hover:bg-brand-purple/90"
            >
              Start Scanning
            </Button>
          </div>
        )}

        {cameraState === "starting" && (
          <div className="flex flex-col items-center gap-3 text-center">
            <Loader2 className="h-10 w-10 animate-spin text-muted-ink" />
            <p className="text-sm text-muted-ink">Requesting camera access…</p>
          </div>
        )}

        {cameraState === "error" && (
          <div className="flex flex-col items-center gap-3 text-center">
            <Camera className="h-12 w-12 text-muted-ink" />
            <p className="font-display text-lg text-paper">Camera access required</p>
            <p className="text-sm text-muted-ink max-w-xs">{cameraErrorMessage}</p>
            <Button
              onClick={startScanning}
              className="bg-brand-purple text-white hover:bg-brand-purple/90"
            >
              Try Again
            </Button>
          </div>
        )}

        <div
          className="relative"
          style={{
            visibility: cameraState === "running" ? "visible" : "hidden",
            position: cameraState === "running" ? "static" : "absolute",
          }}
        >
          <div className="absolute inset-0 z-10 pointer-events-none">
            <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-white rounded-tl" />
            <div className="absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 border-white rounded-tr" />
            <div className="absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2 border-white rounded-bl" />
            <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-white rounded-br" />
          </div>

          <div
            className="absolute inset-x-0 z-10 pointer-events-none overflow-hidden"
            style={{ top: 0, height: "100%" }}
          >
            <div
              className="h-0.5 w-full bg-sage opacity-80"
              style={{ animation: "scanline 2s linear infinite" }}
            />
          </div>

          <div
            id={READER_ELEMENT_ID}
            style={{ width: "300px" }}
            className="rounded-xl overflow-hidden"
          />
        </div>

        {cameraState === "running" && (
          <p className="text-sm text-muted-ink">Point camera at QR code</p>
        )}

        <div className="w-full max-w-xs">
          <button
            onClick={() => setManualOpen((o) => !o)}
            className="w-full text-center text-xs text-muted-ink underline"
          >
            Can't scan? Enter code manually
          </button>
          {manualOpen && (
            <div className="mt-2 flex gap-2">
              <Input
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Paste ticket code here..."
                className="bg-ink/40 border-ink/30 text-paper placeholder:text-muted-ink"
                onKeyDown={(e) => e.key === "Enter" && handleManualSubmit()}
              />
              <Button
                onClick={handleManualSubmit}
                className="shrink-0 bg-ember text-white hover:bg-ember/90"
              >
                Check In
              </Button>
            </div>
          )}
        </div>
      </div>

      {analytics && (
        <div className="border-t border-ink/30 px-6 py-3">
          <div className="flex items-center justify-between text-xs font-mono text-muted-ink mb-1">
            <span>Check-in progress</span>
            <span>
              {analytics.checkedInCount} / {analytics.totalIssued} checked in
            </span>
          </div>
          <div className="h-1 w-full rounded-full bg-ink/30">
            <div
              className="h-1 rounded-full bg-sage transition-all"
              style={{
                width:
                  analytics.totalIssued > 0
                    ? `${(analytics.checkedInCount / analytics.totalIssued) * 100}%`
                    : "0%",
              }}
            />
          </div>
        </div>
      )}

      {overlay.type !== "idle" && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 text-center px-6"
          style={{
            backgroundColor:
              overlay.type === "loading"
                ? "rgba(27,31,61,0.85)"
                : overlay.type === "success"
                  ? "rgba(45,156,138,0.95)"
                  : overlay.type === "already"
                    ? "rgba(245,158,11,0.95)"
                    : "rgba(255,107,74,0.95)",
          }}
          onClick={overlay.type !== "loading" ? dismissOverlay : undefined}
        >
          {overlay.type === "loading" && <Loader2 className="h-16 w-16 animate-spin text-paper" />}
          {overlay.type === "loading" && (
            <p className="font-display text-xl text-paper">Verifying...</p>
          )}

          {overlay.type === "success" && (
            <>
              <CheckCircle className="h-20 w-20 text-white" />
              <p className="font-display text-3xl font-bold text-white">✓ CHECKED IN</p>
              <p className="text-lg text-white">{overlay.name}</p>
              <span className="rounded-full border border-white px-3 py-1 text-sm text-white">
                {overlay.tier}
              </span>
              {overlay.groupSize > 1 && (
                <p className="text-lg font-bold text-white">Admits {overlay.groupSize}</p>
              )}
              {overlay.dayNumber !== undefined && (
                <span className="rounded-full bg-white/20 px-3 py-1 text-sm font-medium text-white">
                  Day {overlay.dayNumber}
                </span>
              )}
              <p className="text-sm text-white/80">{overlay.event}</p>
              <Button
                onClick={dismissOverlay}
                variant="outline"
                className="mt-2 border-white text-white hover:bg-white/10"
              >
                Scan Next
              </Button>
            </>
          )}

          {overlay.type === "already" && (
            <>
              <AlertTriangle className="h-20 w-20 text-white" />
              <p className="font-display text-3xl font-bold text-white">ALREADY SCANNED</p>
              {overlay.name ? (
                <>
                  <p className="text-lg font-semibold text-white">{overlay.name}</p>
                  {overlay.tier && (
                    <p className="text-sm text-white/90">
                      {overlay.tier}
                      {overlay.groupSize && overlay.groupSize > 1
                        ? " \u00b7 Group of " + overlay.groupSize
                        : ""}
                    </p>
                  )}
                  {overlay.event && <p className="text-sm text-white/80">{overlay.event}</p>}
                  <p className="text-sm text-white/80">
                    {overlay.checkedInAt
                      ? "First scanned " +
                        new Date(overlay.checkedInAt).toLocaleString("en-NG", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })
                      : (overlay.message ?? "This ticket was already checked in.")}
                  </p>
                </>
              ) : (
                <p className="text-white">
                  {overlay.message ?? "This ticket was already checked in."}
                </p>
              )}
            </>
          )}

          {overlay.type === "error" && (
            <>
              <XCircle className="h-20 w-20 text-white" />
              <p className="font-display text-3xl font-bold text-white">INVALID TICKET</p>
              <p className="text-white text-sm">{overlay.message}</p>
            </>
          )}
        </div>
      )}

      <style>{`
        @keyframes scanline {
          0% { transform: translateY(0); }
          100% { transform: translateY(300px); }
        }
      `}</style>
    </div>
  );
}
