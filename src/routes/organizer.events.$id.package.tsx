import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch, type ApiEvent } from "@/lib/api";

export const Route = createFileRoute("/organizer/events/$id/package")({
  head: () => ({ meta: [{ title: "Buy Guest Package · Safwah" }] }),
  component: PackagePage,
});

type Package = {
  guests: number;
  pricePerGuest: number;
  totalCostKobo: number;
  effectiveCapacity: number;
};

type PackagesResponse = {
  bufferCapacity: number;
  packages: Package[];
};

type PurchaseResponse = {
  authorizationUrl: string;
  reference: string;
};

function formatNaira(kobo: number) {
  return `₦${(kobo / 100).toLocaleString()}`;
}

function PackagePage() {
  const { id } = Route.useParams();
  useNavigate();

  const [event, setEvent] = useState<ApiEvent | null>(null);
  const [packages, setPackages] = useState<Package[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [purchasing, setPurchasing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    apiFetch<{ event: ApiEvent }>(`/api/events/${id}`)
      .then((eventRes) => {
        if (cancelled) return;
        const type = eventRes.event.applicationRequired ? "application" : "standard";
        return apiFetch<PackagesResponse>(`/api/invitations/packages?type=${type}`).then(
          (pkgRes) => {
            if (cancelled) return;
            setEvent(eventRes.event);
            setPackages(pkgRes.packages);
          },
        );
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
  }, [id]);

  async function handlePurchase() {
    if (selected == null) return;
    setPurchasing(true);
    try {
      const resp = await apiFetch<PurchaseResponse>(`/api/invitations/${id}/purchase-package`, {
        method: "POST",
        body: JSON.stringify({ guests: selected }),
      });

      // Store the pre-purchase capacity baseline so the verify page knows
      // when the webhook has actually landed (capacity increased past this).
      try {
        window.localStorage.setItem("safwah_pending_package_event", id);
        window.localStorage.setItem(
          "safwah_pending_package_baseline",
          String(event?.invitation?.totalCapacity ?? 0),
        );
      } catch {
        // localStorage unavailable — verify page will fall back to polling without a baseline
      }

      const callbackUrl = `${window.location.origin}/organizer/events/${id}/package-verify`;
      const redirectUrl = `${resp.authorizationUrl}?callback_url=${encodeURIComponent(callbackUrl)}`;
      window.location.href = redirectUrl;
    } catch (err) {
      const msg =
        (err as { message?: string })?.message ?? "Could not start payment. Please try again.";
      toast.error(msg);
      setPurchasing(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Link
        to="/organizer"
        className="inline-flex items-center gap-1 text-sm text-muted-ink hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> My Events
      </Link>

      <h1 className="font-display text-3xl text-ink sm:text-4xl">Buy Guest Package</h1>
      {event && (
        <p className="text-sm text-muted-ink">
          For <span className="font-medium text-ink">{event.title}</span>
          {(event.invitation?.totalCapacity ?? 0) > 0 && (
            <> — current capacity: {event.invitation?.totalCapacity} guests</>
          )}
        </p>
      )}
      {event?.applicationRequired && (
        <p className="rounded-lg border border-border-warm bg-paper px-3 py-2 text-xs text-muted-ink">
          This event requires an application, so pricing here reflects the additional applicant
          review.
        </p>
      )}

      {loading && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          Loading packages…
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          Couldn't load packages. Please refresh and try again.
        </div>
      )}

      {!loading && !error && (
        <div className="flex flex-col gap-3">
          {packages.map((pkg) => (
            <button
              key={pkg.guests}
              type="button"
              onClick={() => setSelected(pkg.guests)}
              className={`flex items-center justify-between rounded-xl border p-4 text-left transition-colors ${
                selected === pkg.guests
                  ? "border-brand-purple bg-brand-purple/5"
                  : "border-border-warm bg-surface hover:border-brand-purple/50"
              }`}
            >
              <div>
                <p className="font-medium text-ink">{pkg.guests} guests</p>
                <p className="text-xs text-muted-ink">
                  Includes a free buffer — up to {pkg.effectiveCapacity} total RSVPs
                </p>
              </div>
              <div className="flex items-center gap-3">
                <p className="font-mono text-sm text-ink">{formatNaira(pkg.totalCostKobo)}</p>
                {selected === pkg.guests && <Check className="h-5 w-5 text-brand-purple" />}
              </div>
            </button>
          ))}

          <Button
            onClick={handlePurchase}
            disabled={selected == null || purchasing}
            className="mt-4 gap-2"
          >
            {purchasing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Redirecting to payment…
              </>
            ) : (
              "Continue to Payment"
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
