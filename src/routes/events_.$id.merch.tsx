import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, ArrowLeft, ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GuestAccessSheet } from "@/components/GuestAccessSheet";
import { MerchProductCard } from "@/components/MerchProductCard";
import { MerchProductSheet } from "@/components/MerchProductSheet";
import { apiFetch, naira, koboToNaira, type ApiMerchItem } from "@/lib/api";

export const Route = createFileRoute("/events_/$id/merch")({
  head: () => ({ meta: [{ title: "Shop · Safwah" }] }),
  component: MerchShop,
});

type PayResp = { success: boolean; authorizationUrl: string; reference: string };

type Selection = { itemId: string; variantLabel?: string; qty: number };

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

// One cart line is one product in one size/color, so a product can appear several times.
const lineKey = (itemId: string, variantLabel?: string) => `${itemId}::${variantLabel ?? ""}`;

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
  const [shipping, setShipping] = useState<ShippingDraft>({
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
  const [openItemId, setOpenItemId] = useState<string | null>(null);
  const [guestSheet, setGuestSheet] = useState<"buy" | "verify" | null>(null);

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
      for (const [key, saved] of Object.entries(draft.selections ?? {})) {
        // Carts saved before multi-color shopping are keyed by the item id alone.
        const itemId = saved.itemId ?? key;
        const item = items.find((i) => i._id === itemId);
        if (!item || saved.qty <= 0) continue;
        if (
          item.variants.length > 0 &&
          !item.variants.some((v) => v.label === saved.variantLabel)
        ) {
          continue;
        }
        valid[lineKey(itemId, saved.variantLabel)] = {
          itemId,
          variantLabel: saved.variantLabel,
          qty: saved.qty,
        };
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

  // Set (or remove, when qty is 0) one item's line in the cart.
  function saveSelection(itemId: string, variantLabel: string | undefined, qty: number) {
    const key = lineKey(itemId, variantLabel);
    setSelections((prev) => {
      const next = { ...prev };
      if (qty <= 0) {
        delete next[key];
      } else {
        next[key] = { itemId, variantLabel, qty };
      }
      return next;
    });
  }

  // Quick +/- from the product card (items without sizes).
  function changeQty(itemId: string, delta: number) {
    const current = selections[lineKey(itemId, undefined)];
    saveSelection(itemId, undefined, (current?.qty ?? 0) + delta);
  }

  function clearCart() {
    setSelections({});
    setRestored(false);
    writeDraft(resolvedEventId, null);
  }

  const cartLines = Object.values(selections)
    .filter((sel) => sel.qty > 0)
    .map((sel) => ({ item: items.find((i) => i._id === sel.itemId), sel }))
    .filter((line): line is { item: ApiMerchItem; sel: Selection } => !!line.item);

  const cartCount = cartLines.reduce((sum, { sel }) => sum + (sel?.qty ?? 0), 0);
  const totalKobo = cartLines.reduce((sum, { item, sel }) => sum + item.price * (sel?.qty ?? 0), 0);
  const openItem = items.find((i) => i._id === openItemId) ?? null;
  const showShipping =
    cartLines.length > 0 &&
    (fulfillmentMode === "ship" || (fulfillmentMode === "both" && chosenMode === "ship"));

  // Shopping needs a confirmed email. login() writes the session to
  // localStorage synchronously, so checkout can re-run right after the sheet.
  function sessionState(): "none" | "unverified" | "ok" {
    try {
      if (!window.localStorage.getItem("safwah_token")) return "none";
      const raw = window.localStorage.getItem("safwah_user");
      const u = raw ? (JSON.parse(raw) as { isVerified?: boolean }) : null;
      return u && u.isVerified === false ? "unverified" : "ok";
    } catch {
      return "ok";
    }
  }

  async function handleCheckout() {
    if (cartLines.length === 0) return;
    const state = sessionState();
    if (state === "none") {
      setGuestSheet("buy");
      return;
    }
    if (state === "unverified") {
      setGuestSheet("verify");
      return;
    }
    setBusy(true);
    setCheckoutError(null);
    try {
      const resolvedMode = fulfillmentMode === "both" ? chosenMode : fulfillmentMode;

      if (resolvedMode === "ship") {
        if (
          !shipping.fullName ||
          !shipping.phone ||
          !shipping.address ||
          !shipping.city ||
          !shipping.state
        ) {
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
      setCheckoutError(
        (err as { message?: string })?.message ?? "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="aspect-[4/5] animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  if (notAvailable) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-sm text-muted-ink">The shop isn't available for this event.</p>
        <Link to="/events/$id" params={{ id }} className="mt-4 inline-block">
          <Button variant="outline">Back to event</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-36 pt-6 sm:px-6 sm:pt-10">
      <GuestAccessSheet
        key={guestSheet ?? "closed"}
        open={guestSheet !== null}
        purpose={guestSheet ?? "buy"}
        title="Where should we send your order updates?"
        redirectPath={`/events/${id}/merch`}
        onClose={() => setGuestSheet(null)}
        onReady={() => {
          setGuestSheet(null);
          void handleCheckout();
        }}
      />
      <Link
        to="/events/$id"
        params={{ id }}
        className="inline-flex items-center gap-1 text-sm text-muted-ink hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> Back to event
      </Link>

      <h1 className="mt-4 font-display text-2xl text-ink sm:text-3xl">Event shop</h1>
      <p className="mt-1 text-sm text-muted-ink">
        Tap an item to see the details, choose your size and add it to your cart.
      </p>

      {restored && cartLines.length > 0 && (
        <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-border-warm bg-surface px-4 py-3 text-sm">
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

      {items.length === 0 ? (
        <div className="mt-8 flex flex-col items-center gap-3 rounded-2xl border border-border-warm bg-surface p-10 text-center">
          <ShoppingBag className="h-10 w-10 text-muted-ink" strokeWidth={1.5} />
          <p className="text-sm text-muted-ink">Nothing is for sale yet. Check back soon.</p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {items.map((item) => (
            <MerchProductCard
              key={item._id}
              item={item}
              qty={Object.values(selections)
                .filter((s) => s.itemId === item._id)
                .reduce((n, s) => n + s.qty, 0)}
              onOpen={() => setOpenItemId(item._id)}
              onChangeQty={(delta) => changeQty(item._id, delta)}
            />
          ))}
        </div>
      )}

      {cartLines.length > 0 && (
        <section className="mt-8 rounded-2xl border border-border-warm bg-surface p-4 sm:p-5">
          <h2 className="font-display text-lg text-ink">Your cart</h2>
          <ul className="mt-2 divide-y divide-border-warm">
            {cartLines.map(({ item, sel }) => (
              <li
                key={lineKey(item._id, sel.variantLabel)}
                className="flex items-center gap-3 py-3"
              >
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-muted">
                  {item.images[0] && (
                    <img src={item.images[0]} alt="" className="h-full w-full object-cover" />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setOpenItemId(item._id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-sm font-medium text-ink">{item.name}</p>
                  <p className="text-xs text-muted-ink">
                    {sel?.variantLabel ? `${sel.variantLabel} · ` : ""}
                    {sel?.qty} × {naira(koboToNaira(item.price))}
                  </p>
                </button>
                <p className="text-sm font-semibold text-ink">
                  {naira(koboToNaira(item.price * (sel?.qty ?? 0)))}
                </p>
                <button
                  type="button"
                  onClick={() => saveSelection(item._id, sel?.variantLabel, 0)}
                  className="rounded-md p-2 text-muted-ink hover:text-ink"
                  aria-label={`Remove ${item.name} from cart`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {cartLines.length > 0 && fulfillmentMode === "both" && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(["pickup", "ship"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setChosenMode(mode)}
              aria-pressed={chosenMode === mode}
              className={`rounded-2xl border p-4 text-left transition-colors ${
                chosenMode === mode
                  ? "border-brand-purple bg-brand-purple/5"
                  : "border-border-warm bg-surface"
              }`}
            >
              <p className="text-sm font-medium text-ink">
                {mode === "pickup" ? "Pickup from the organizer" : "Ship to me"}
              </p>
              <p className="mt-0.5 text-xs text-muted-ink">
                {mode === "pickup"
                  ? "Collect your items from the organizer with your order code."
                  : "The organizer ships your order to your address."}
              </p>
            </button>
          ))}
        </div>
      )}

      {cartLines.length > 0 && fulfillmentMode === "pickup" && (
        <p className="mt-4 rounded-xl border border-border-warm bg-surface px-4 py-3 text-sm text-muted-ink">
          These items are collected from the organizer. You'll get an order code after you pay.
        </p>
      )}

      {showShipping && (
        <section className="mt-4 flex flex-col gap-3 rounded-2xl border border-border-warm bg-surface p-4 sm:p-5">
          <h2 className="font-display text-lg text-ink">Shipping details</h2>
          <Field label="Full name">
            <Input
              className="h-11"
              autoComplete="name"
              value={shipping.fullName}
              onChange={(e) => setShipping((s) => ({ ...s, fullName: e.target.value }))}
            />
          </Field>
          <Field label="Phone">
            <Input
              className="h-11"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={shipping.phone}
              onChange={(e) => setShipping((s) => ({ ...s, phone: e.target.value }))}
            />
          </Field>
          <Field label="Address">
            <Input
              className="h-11"
              autoComplete="street-address"
              value={shipping.address}
              onChange={(e) => setShipping((s) => ({ ...s, address: e.target.value }))}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="City">
              <Input
                className="h-11"
                autoComplete="address-level2"
                value={shipping.city}
                onChange={(e) => setShipping((s) => ({ ...s, city: e.target.value }))}
              />
            </Field>
            <Field label="State">
              <Input
                className="h-11"
                autoComplete="address-level1"
                value={shipping.state}
                onChange={(e) => setShipping((s) => ({ ...s, state: e.target.value }))}
              />
            </Field>
          </div>
        </section>
      )}

      {cartLines.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border-warm bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="min-w-0">
              <p className="text-xs text-muted-ink">
                {cartCount} item{cartCount === 1 ? "" : "s"} · Total
              </p>
              <p className="font-display text-xl text-ink">{naira(koboToNaira(totalKobo))}</p>
              {checkoutError && <p className="mt-0.5 text-xs text-ember">{checkoutError}</p>}
            </div>
            <Button
              onClick={handleCheckout}
              disabled={busy}
              className="h-12 shrink-0 gap-2 px-6 text-base"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Checkout
            </Button>
          </div>
        </div>
      )}

      {openItem && (
        <MerchProductSheet
          key={openItem._id}
          item={openItem}
          lines={Object.values(selections).filter((s) => s.itemId === openItem._id)}
          onClose={() => setOpenItemId(null)}
          onSave={(variantLabel, qty) => saveSelection(openItem._id, variantLabel, qty)}
        />
      )}
    </div>
  );
}
