import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";

export const Route = createFileRoute("/organizer/events/$id/package-verify")({
  validateSearch: (s: Record<string, unknown>) => ({
    status: (s.status as string | undefined) ?? undefined,
    trxref: (s.trxref as string | undefined) ?? undefined,
    reference: (s.reference as string | undefined) ?? undefined,
  }),
  head: () => ({ meta: [{ title: "Confirming Payment · Safwah" }] }),
  component: PackageVerifyPage,
});

type State =
  | { kind: "verifying" }
  | { kind: "success"; capacity: number }
  | { kind: "timeout" }
  | { kind: "cancelled" };

function PackageVerifyPage() {
  const { id } = Route.useParams();
  const search = useSearch({ from: "/organizer/events/$id/package-verify" });
  const [state, setState] = useState<State>({ kind: "verifying" });
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState(false);
  const cancelledRef = useRef(false);

  const reference = search.reference ?? search.trxref ?? "";

  useEffect(() => {
    cancelledRef.current = false;

    if (search.status === "cancelled") {
      setState({ kind: "cancelled" });
      return;
    }
    if (!reference) {
      setState({ kind: "timeout" });
      return;
    }

    const maxAttempts = 5;

    const run = async (attempt: number) => {
      try {
        const resp = await apiFetch<{ success: boolean; status: string; totalCapacity?: number }>(
          `/api/invitations/${id}/verify-package/${reference}`,
          { method: "POST" },
        );
        if (cancelledRef.current) return;

        if (resp.status === "paid" && typeof resp.totalCapacity === "number") {
          try {
            window.localStorage.removeItem("safwah_pending_package_event");
            window.localStorage.removeItem("safwah_pending_package_baseline");
          } catch {
            /* ignore */
          }
          setState({ kind: "success", capacity: resp.totalCapacity });
          return;
        }

        if (attempt >= maxAttempts) {
          setState({ kind: "timeout" });
          return;
        }

        setTimeout(() => {
          if (!cancelledRef.current) run(attempt + 1);
        }, 2500);
      } catch {
        if (attempt >= maxAttempts) {
          setState({ kind: "timeout" });
          return;
        }
        setTimeout(() => {
          if (!cancelledRef.current) run(attempt + 1);
        }, 2500);
      }
    };

    run(0);
    return () => {
      cancelledRef.current = true;
    };
  }, [id, reference, search.status]);

  async function handlePublish() {
    setPublishing(true);
    try {
      await apiFetch(`/api/events/${id}/publish`, { method: "PATCH" });
      toast.success("Event published and live!");
      setPublished(true);
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed to publish.");
    } finally {
      setPublishing(false);
    }
  }

  if (state.kind === "verifying") {
    return (
      <Wrapper>
        <Loader2 className="h-10 w-10 animate-spin text-brand-purple" />
        <h1 className="mt-6 font-display text-2xl text-ink">Confirming your payment…</h1>
        <p className="mt-2 text-sm text-muted-ink">This should only take a moment.</p>
      </Wrapper>
    );
  }

  if (state.kind === "cancelled") {
    return (
      <Wrapper>
        <XCircle className="h-10 w-10 text-ember" />
        <h1 className="mt-6 font-display text-2xl text-ink">Payment cancelled</h1>
        <p className="mt-2 max-w-md text-sm text-muted-ink">
          No charge was made. You can try purchasing a package again.
        </p>
        <Button asChild className="mt-6 h-12 px-6 text-base">
          <Link to="/organizer/events/$id/package" params={{ id }}>
            Try Again
          </Link>
        </Button>
      </Wrapper>
    );
  }

  if (state.kind === "timeout") {
    return (
      <Wrapper>
        <Loader2 className="h-10 w-10 text-muted-ink" />
        <h1 className="mt-6 font-display text-2xl text-ink">Still processing…</h1>
        <p className="mt-2 max-w-md text-sm text-muted-ink">
          Your payment may have gone through — capacity updates can take a minute longer than usual.
          Refresh this page in a bit, or check My Events.
        </p>
        <Button asChild variant="outline" className="mt-6 h-12 px-6 text-base">
          <Link to="/organizer">My Events</Link>
        </Button>
      </Wrapper>
    );
  }

  // success
  return (
    <Wrapper>
      <CheckCircle2 className="h-10 w-10 text-sage" />
      <h1 className="mt-6 font-display text-2xl text-ink">Package purchased!</h1>
      <p className="mt-2 text-sm text-muted-ink">
        Your event now has capacity for {state.capacity} guests.
      </p>

      {published ? (
        <p className="mt-6 text-sm font-medium text-sage">Your event is live!</p>
      ) : (
        <div className="mt-6 w-full max-w-sm rounded-xl border border-border-warm bg-surface p-4 text-left">
          <p className="text-sm text-ink">Your event is still a draft.</p>
          <p className="mt-1 text-xs text-muted-ink">
            Publish it now so guests can start claiming invitations, or publish later from My
            Events.
          </p>
          <Button onClick={handlePublish} disabled={publishing} className="mt-3 w-full gap-2">
            {publishing && <Loader2 className="h-4 w-4 animate-spin" />}
            Publish Event
          </Button>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Button asChild variant="outline" className="h-12 px-6 text-base">
          <Link to="/organizer/events/$id/package" params={{ id }}>
            Buy More Guest Package
          </Link>
        </Button>
        <Button asChild className="h-12 px-6 text-base">
          <Link to="/organizer">My Events</Link>
        </Button>
      </div>
    </Wrapper>
  );
}

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      {children}
    </div>
  );
}
