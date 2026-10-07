import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Minus, Plus, Loader2, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RequireAuth } from "@/components/RequireAuth";
import { apiFetch, naira, koboToNaira, type ApiMerchItem } from "@/lib/api";

export const Route = createFileRoute("/events_/$id/merch")({
  head: () => ({ meta: [{ title: "Merch · Safwah" }] }),
  component: () => (
    <RequireAuth>
      <MerchShop />
    </RequireAuth>
  ),
});

type PayResp = { success: boolean; authorizationUrl: string; reference: string };

type Selection = { variantLabel?: string; qty: number };

type ShippingDraft = {
  fullName: string;
  phone: string;
  address: string;
  city: string;
  state: string;
};

type CartDraft = {
  selections: Record<string, Selection>;
  chosenMode: "pickup" | "ship";
  shipping: ShippingDraft;
  savedAt: number;
  checkoutStartedAt?: number;
};

// A saved cart lives on this device for a week, per event.
const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const draftKey = (eventId: string) => `safwah_merch_cart_${eventId}`;

function readDraft(eventId: string): CartDraft | null {
  try {
    const raw = window.localStorage.getItem(draftKey(eventId));
    if (!raw) return null;
    const draft = JSON.parse(raw) as CartDraft;
    if (!draft.savedAt || Date.now() - draft.savedAt > DRAFT_TTL_MS) {
      window.localStorage.removeItem(draftKey(eventId));
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

function writeDraft(eventId: string, draft: CartDraft | null) {
  try {
    if (draft) window.localStorage.setItem(draftKey(eventId), JSON.stringify(draft));
    else window.localStorage.removeItem(draftKey(eventId));
  } catch {
    /* storage unavailable — saving a cart is a convenience, not a requirement */
  }
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function MerchShop() {
  const { id } = Route.useParams();

  const [items, setItems] = useState<ApiMerchItem[]>([]);
  const [resolvedEventId, setResolvedEventId] = useState<string>(id);
  const [fulfillmentMode, setFulfillmentMode] = useState<"pickup" | "ship" | "both">("pickup");
  const [loading, setLoading] = useState(true);
  const [notAvailable, setNotAvailable] = useState(false);
  const [selections, setSelections] = useState<Record<string, Selection>>({});
  const [chosenMode, setChosenMode] = useState<"pickup" | "ship">("pickup");
  const [shipping, setShipping] = useState({
    fullName: "",
    phone: "",
    address: "",
    city: "",
    state: "",
  });
  const [busy, setBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    apiFetch<{
      items: ApiMerchItem[];
      fulfillmentMode: "pickup" | "ship" | "both";
      eventId: string;
    }>(`/api/merch/event/${id}`)
      .then((res) => {
        setItems(res.items);
        setFulfillmentMode(res.fulfillmentMode);
        setChosenMode(res.fulfillmentMode === "ship" ? "ship" : "pickup");
        setResolvedEventId(res.eventId);
      })
      .catch(() => setNotAvailable(true))
      .finally(() => setLoading(false));
  }, [id]);

  // Restore a saved cart once the shop has loaded.
  useEffect(() => {
    if (loading || notAvailable || draftReady) return;
    let cancelled = false;
    (async () => {
      const draft = readDraft(resolvedEventId);
      if (!draft) {
        if (!cancelled) setDraftReady(true);
        return;
      }

      // If this cart was already checked out and paid, drop it instead of restoring it.
      if (draft.checkoutStartedAt) {
        try {
          const res = await apiFetch<{
            orders: { event: { _id: string } | null; paidAt: string | null }[];
          }>("/api/merch-orders/mine");
          const alreadyPaid = res.orders.some(
            (o) =>
              o.event?._id === resolvedEventId &&
              o.paidAt &&
              new Date(o.paidAt).getTime() >= (draft.checkoutStartedAt ?? 0),
          );
          if (alreadyPaid) {
            writeDraft(resolvedEventId, null);
            if (!cancelled) setDraftReady(true);
            return;
          }
        } catch {
          /* couldn't check — restore the cart anyway */
        }
      }

      if (cancelled) return;

      // Keep only lines that still exist in the shop.
      const valid: Record<string, Selection> = {};
      for (const item of items) {
        const sel = draft.selections?.[item._id];
        if (!sel || sel.qty <= 0) continue;
        if (item.variants.length > 0 && !item.variants.some((v) => v.label === sel.variantLabel)) {
          continue;
        }
        valid[item._id] = sel;
      }
      if (Object.keys(valid).length > 0) {
        setSelections(valid);
        setShipping((s) => ({ ...s, ...draft.shipping }));
        if (fulfillmentMode === "both") setChosenMode(draft.chosenMode);
        setRestored(true);
      }
      setDraftReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [loading, notAvailable, draftReady, resolvedEventId, items, fulfillmentMode]);

  // Save the cart as the buyer builds it, so they can come back later.
  useEffect(() => {
    if (!draftReady) return;
    const hasLines = Object.values(selections).some((s) => s.qty > 0);
    if (!hasLines) {
      writeDraft(resolvedEventId, null);
      return;
    }
    const existing = readDraft(resolvedEventId);
    writeDraft(resolvedEventId, {
      selections,
      chosenMode,
      shipping,
      savedAt: Date.now(),
      checkoutStartedAt: existing?.checkoutStartedAt,
    });
  }, [draftReady, selections, chosenMode, shipping, resolvedEventId]);

  function setQty(itemId: string, delta: number, defaultVariant?: string) {
    setSelections((prev) => {
      const current = prev[itemId] ?? { variantLabel: defaultVariant, qty: 0 };
      const nextQty = Math.max(0, current.qty + delta);
      return { ...prev, [itemId]: { ...current, qty: nextQty } };
    });
  }

  function setVariant(itemId: string, variantLabel: string) {
    setSelections((prev) => ({
      ...prev,
      [itemId]: { variantLabel, qty: prev[itemId]?.qty ?? 0 },
    }));
  }

  function clearCart() {
    setSelections({});
    setRestored(false);
    writeDraft(resolvedEventId, null);
  }

  const cartLines = items
    .map((item) => ({ item, sel: selections[item._id] }))
    .filter(({ sel }) => sel && sel.qty > 0);

  const totalKobo = cartLines.reduce((sum, { item, sel }) => sum + item.price * (sel?.qty ?? 0), 0);

  async function handleCheckout() {
    if (cartLines.length === 0) return;
    setBusy(true);
    setCheckoutError(null);
    try {
      const resolvedMode = fulfillmentMode === "both" ? chosenMode : fulfillmentMode;

      if (resolvedMode === "ship") {
        if (!shipping.fullName || !shipping.phone || !shipping.address || !shipping.city || !shipping.state) {
          setCheckoutError("Please fill in your shipping details.");
          setBusy(false);
          return;
        }
      }

      const body: Record<string, unknown> = {
        eventId: resolvedEventId,
        items: cartLines.map(({ item, sel }) => ({
          merchItemId: item._id,
          variantLabel: sel?.variantLabel,
          quantity: sel?.qty,
        })),
      };
      if (fulfillmentMode === "both") body.fulfillmentMode = resolvedMode;
      if (resolvedMode === "ship") body.shippingAddress = shipping;

      const orderResp = await apiFetch<{ order: { _id: string } }>("/api/merch-orders/checkout", {
        method: "POST",
        body: JSON.stringify(body),
      });

      const payResp = await apiFetch<PayResp>(`/api/merch-orders/${orderResp.order._id}/pay`, {
        method: "POST",
      });

      try {
        window.localStorage.setItem("safwah_pending_reference", payResp.reference);
      } catch {
        /* ignore */
      }

      writeDraft(resolvedEventId, {
        selections,
        chosenMode,
        shipping,
        savedAt: Date.now(),
        checkoutStartedAt: Date.now(),
      });

      const callbackUrl = `${window.location.origin}/payment/verify`;
      window.location.href = `${payResp.authorizationUrl}?callback_url=${encodeURIComponent(callbackUrl)}`;
    } catch (err) {
      setCheckoutError((err as { message?: string })?.message ?? "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-muted-ink">Loading…</div>;
  }

  if (notAvailable) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-sm text-muted-ink">Merch isn't available for this event.</p>
        <Link to="/events/$id" params={{ id }} className="mt-4 inline-block">
          <Button variant="outline">Back to event</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link
        to="/events/$id"
        params={{ id }}
        className="inline-flex items-center gap-1 text-sm text-muted-ink hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> Back to event
      </Link>
      <h1 className="mt-3 font-display text-3xl text-ink">Merch</h1>

      {restored && cartLines.length > 0 && (
        <div className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-border-warm bg-surface px-4 py-3 text-sm">
          <p className="text-ink">We saved your cart from earlier. Pick up where you left off.</p>
          <button
            type="button"
            onClick={clearCart}
            className="shrink-0 text-xs font-medium text-brand-purple underline"
          >
            Clear cart
          </button>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-4">
        {items.map((item) => {
          const sel = selections[item._id];
          return (
            <div
              key={item._id}
              className="flex flex-col gap-3 rounded-2xl border border-border-warm bg-surface p-4 sm:flex-row sm:items-center"
            >
              <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-muted">
                {item.images[0] && (
                  <img src={item.images[0]} alt={item.name} className="h-full w-full object-cover" />
                )}
              </div>
              <div className="flex-1">
                <h3 className="font-display text-lg text-ink">{item.name}</h3>
                {item.description && <p className="text-sm text-muted-ink">{item.description}</p>}
                <p className="mt-1 text-sm font-semibold text-ink">
                  {naira(koboToNaira(item.price))}
                </p>
                {item.variants.length > 0 && (
                  <select
                    className="mt-2 h-9 w-full max-w-[180px] rounded-md border border-border-warm bg-background px-2 text-sm"
                    value={sel?.variantLabel ?? ""}
                    onChange={(e) => setVariant(item._id, e.target.value)}
                  >
                    <option value="" disabled>
                      Choose size
                    </option>
                    {item.variants.map((v) => (
                      <option key={v.label} value={v.label}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="flex items-center gap-3">
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => setQty(item._id, -1)}
                  disabled={!sel?.qty}
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <span className="w-6 text-center text-sm font-semibold text-ink">{sel?.qty ?? 0}</span>
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => setQty(item._id, 1)}
                  disabled={item.variants.length > 0 && !sel?.variantLabel}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {fulfillmentMode === "both" && cartLines.length > 0 && (
        <div className="mt-6 flex gap-4 rounded-2xl border border-border-warm bg-surface p-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              checked={chosenMode === "pickup"}
              onChange={() => setChosenMode("pickup")}
            />
            Pickup at the event
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" checked={chosenMode === "ship"} onChange={() => setChosenMode("ship")} />
            Ship to me
          </label>
        </div>
      )}

      {(fulfillmentMode === "ship" || (fulfillmentMode === "both" && chosenMode === "ship")) &&
        cartLines.length > 0 && (
          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-border-warm bg-surface p-4">
            <h2 className="font-display text-lg text-ink">Shipping Details</h2>
            <Field label="Full Name">
              <Input
                value={shipping.fullName}
                onChange={(e) => setShipping((s) => ({ ...s, fullName: e.target.value }))}
              />
            </Field>
            <Field label="Phone">
              <Input
                value={shipping.phone}
                onChange={(e) => setShipping((s) => ({ ...s, phone: e.target.value }))}
              />
            </Field>
            <Field label="Address">
              <Input
                value={shipping.address}
                onChange={(e) => setShipping((s) => ({ ...s, address: e.target.value }))}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="City">
                <Input
                  value={shipping.city}
                  onChange={(e) => setShipping((s) => ({ ...s, city: e.target.value }))}
                />
              </Field>
              <Field label="State">
                <Input
                  value={shipping.state}
                  onChange={(e) => setShipping((s) => ({ ...s, state: e.target.value }))}
                />
              </Field>
            </div>
          </div>
        )}

      {cartLines.length > 0 && (
        <div className="sticky bottom-4 mt-6 flex items-center justify-between rounded-2xl border border-border-warm bg-surface p-4 shadow-lg">
          <div>
            <p className="text-xs text-muted-ink">Total</p>
            <p className="font-display text-xl text-ink">{naira(koboToNaira(totalKobo))}</p>
            {checkoutError && <p className="mt-1 text-xs text-ember">{checkoutError}</p>}
          </div>
          <Button onClick={handleCheckout} disabled={busy} className="gap-2">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Checkout
          </Button>
        </div>
      )}
    </div>
  );
}