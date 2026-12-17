import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, ShieldCheck, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GuestAccessSheet } from "@/components/GuestAccessSheet";
import { API_BASE, apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/live/$slug")({
  component: LiveJoinPage,
});

type JoinResp = {
  success: boolean;
  admissionId: string;
  sessionToken: string;
  seatIndex: number;
  openPath: string;
  heartbeatMs: number;
};

type ApiError = { status?: number; message?: string; reason?: string };

// Stable per-browser id, so the same device reconnecting is never mistaken
// for a second person trying to use the seat.
const DEVICE_KEY = "safwah_device";
function deviceHash(): string {
  try {
    let id = window.localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      window.localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

function LiveJoinPage() {
  const { slug } = Route.useParams();
  const { user } = useAuth();

  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<JoinResp | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [linkToken, setLinkToken] = useState<string | null>(null);

  const beat = useRef<ReturnType<typeof setInterval> | null>(null);

  // Personal join links carry ?t=<token>. Read it off the URL directly rather
  // than through typed search params — nothing else on this page needs them.
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("t");
    if (t) setLinkToken(t);
  }, []);

  const join = useCallback(
    async (accessToken?: string | null) => {
      setBusy(true);
      setError(null);
      try {
        const res = await apiFetch<JoinResp>(`/api/live/${slug}/join`, {
          method: "POST",
          body: JSON.stringify({
            accessCode: accessToken ? undefined : code.trim(),
            accessToken: accessToken ?? undefined,
            deviceHash: deviceHash(),
          }),
        });
        setSession(res);
        // New tab, so this page stays alive to hold the seat and show status.
        window.open(`${API_BASE}${res.openPath}`, "_blank", "noopener");
      } catch (e) {
        const err = e as ApiError;
        if (err.status === 401) {
          setShowAuth(true);
        } else {
          setError(err.message ?? "Something went wrong. Please try again.");
        }
      } finally {
        setBusy(false);
      }
    },
    [code, slug],
  );

  // Hold the seat while this tab is open. Stops on its own if the session was
  // taken over or the seat was revoked.
  useEffect(() => {
    if (!session) return;

    const tick = async () => {
      try {
        const res = await apiFetch<{ alive: boolean }>(
          `/api/live/${session.admissionId}/heartbeat`,
          { method: "POST", body: JSON.stringify({ sessionToken: session.sessionToken }) },
        );
        if (!res.alive) {
          setSession(null);
          setError("Your seat was opened on another device.");
        }
      } catch {
        // A dropped beat is fine — the next one re-establishes the hold.
      }
    };

    beat.current = setInterval(tick, session.heartbeatMs);
    return () => {
      if (beat.current) clearInterval(beat.current);
    };
  }, [session]);

  const leave = useCallback(async () => {
    if (!session) return;
    try {
      await apiFetch(`/api/live/${session.admissionId}/leave`, {
        method: "POST",
        body: JSON.stringify({ sessionToken: session.sessionToken }),
      });
    } catch {
      // Nothing useful to do — the seat frees itself shortly anyway.
    }
    setSession(null);
  }, [session]);

  if (session) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <ShieldCheck className="h-12 w-12 text-emerald-600" />
        <h1 className="text-2xl font-semibold">You're in</h1>
        <p className="text-muted-foreground">
          Seat {session.seatIndex} · the meeting opened in a new tab.
        </p>
        <p className="rounded-lg bg-muted px-4 py-3 text-sm">
          Keep this tab open while you're in the meeting so your seat stays held.
        </p>
        <Button variant="outline" onClick={leave}>
          I've left the meeting
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-5 px-4">
      <Video className="h-10 w-10 text-muted-foreground" />
      <div className="text-center">
        <h1 className="text-2xl font-semibold">Join the meeting</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Enter the access code from your ticket email.
        </p>
      </div>

      <Input
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="K7P2-M4X9"
        className="text-center text-lg tracking-widest"
        autoComplete="off"
      />

      {error && <p className="text-center text-sm text-destructive">{error}</p>}

      <Button
        className="w-full"
        disabled={busy || (!code.trim() && !linkToken)}
        onClick={() => (user ? join(linkToken) : setShowAuth(true))}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Join meeting"}
      </Button>

      <GuestAccessSheet
        open={showAuth}
        purpose="claim"
        title="Verify your email to join"
        redirectPath={`/live/${slug}`}
        onClose={() => setShowAuth(false)}
        onReady={() => {
          setShowAuth(false);
          void join(linkToken);
        }}
      />
    </div>
  );
}
