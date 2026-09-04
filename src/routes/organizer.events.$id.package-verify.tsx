import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch, type ApiEvent } from "@/lib/api";

export const Route = createFileRoute("/organizer/events/$id/package-verify")({
  validateSearch: (s: Record<string, unknown>) => ({
    status: (s.status as string | undefined) ?? undefined,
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
  const cancelledRef = useRef(false);

  let baseline = 0;
  try {
    const stored = window.localStorage.getItem("safwah_pending_package_baseline");
    baseline = stored ? Number(stored) : 0;
  } catch {
    baseline = 0;
  }

  useEffect(() => {
    cancelledRef.current = false;

    if (search.status === "cancelled") {
      setState({ kind: "cancelled" });
      return;
    }

    const maxAttempts = 8;

    const run = async (attempt: number) => {
      try {
        const resp = await apiFetch<{ event: ApiEvent }>(`/api/events/${id}`);
        if (cancelledRef.current) return;
        const capacity = resp.event.invitation?.totalCapacity ?? 0;

        if (capacity > baseline) {
          try {
            window.localStorage.removeItem("safwah_pending_package_event");
            window.localStorage.removeItem("safwah_pending_package_baseline");
          } catch {
            // ignore
          }
          setState({ kind: "success", capacity });
          return;
        }

        if (attempt >= maxAttempts) {
          setState({ kind: "timeout" });
          return;
        }

        setTimeout(() => {
          if (!cancelledRef.current) run(attempt + 1);
        }, 2000);
      } catch {
        if (attempt >= maxAttempts) {
          setState({ kind: "timeout" });
          return;
        }
        setTimeout(() => {
          if (!cancelledRef.current) run(attempt + 1);
        }, 2000);
      }
    };

    run(1);
    return () => {
      cancelledRef.current = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, search.status]);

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
          Your payment may have gone through — capacity updates can take a minute
          longer than usual. Refresh this page in a bit, or check My Events.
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
      <Button asChild className="mt-6 h-12 px-6 text-base">
        <Link to="/organizer">My Events</Link>
      </Button>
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