import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Package } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { RequireAuth } from "@/components/RequireAuth";
import { apiFetch, naira, koboToNaira } from "@/lib/api";

export const Route = createFileRoute("/my-orders")({
  head: () => ({ meta: [{ title: "My Orders · Safwah" }] }),
  component: () => (
    <RequireAuth>
      <MyOrdersPage />
    </RequireAuth>
  ),
});

type FulfillmentStatus = "pending" | "fulfilled" | "shipped" | "delivered";

type MyMerchOrder = {
  _id: string;
  event: {
    _id: string;
    title: string;
    startDate?: string;
    venue?: { name?: string; city?: string };
  } | null;
  items: { itemName: string; variantLabel?: string; quantity: number }[];
  totalAmount: number;
  fulfillmentMode: "pickup" | "ship";
  fulfillmentStatus: FulfillmentStatus;
  trackingNumber: string | null;
  shippingAddress?: {
    fullName: string;
    phone: string;
    address: string;
    city: string;
    state: string;
  };
  paidAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  fulfilledAt: string | null;
  pickupCode: string;
};

function fmtDate(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function statusLabel(o: MyMerchOrder) {
  if (o.fulfillmentMode === "pickup") {
    return o.fulfillmentStatus === "fulfilled" ? "Picked up" : "Awaiting pickup";
  }
  if (o.fulfillmentStatus === "delivered") return "Delivered";
  if (o.fulfillmentStatus === "shipped") return "Shipped";
  return "Awaiting shipment";
}

function buildSteps(o: MyMerchOrder) {
  if (o.fulfillmentMode === "pickup") {
    const picked = o.fulfillmentStatus === "fulfilled";
    return {
      steps: [
        { label: "Order paid", at: o.paidAt },
        { label: "Picked up", at: picked ? o.fulfilledAt : null },
      ],
      reached: picked ? 2 : 1,
    };
  }
  const reached =
    o.fulfillmentStatus === "delivered" ? 3 : o.fulfillmentStatus === "shipped" ? 2 : 1;
  return {
    steps: [
      { label: "Order paid", at: o.paidAt },
      { label: "Shipped", at: o.shippedAt },
      { label: "Delivered", at: o.deliveredAt },
    ],
    reached,
  };
}

function Timeline({ order }: { order: MyMerchOrder }) {
  const { steps, reached } = buildSteps(order);
  return (
    <ol className="flex items-start gap-2">
      {steps.map((s, i) => {
        const done = i < reached;
        return (
          <li key={s.label} className="flex flex-1 flex-col gap-1">
            <div className="flex items-center gap-2">
              <span
                className={`h-3 w-3 shrink-0 rounded-full ${
                  done ? "bg-brand-purple" : "border border-border-warm bg-surface"
                }`}
              />
              {i < steps.length - 1 && (
                <span
                  className={`h-px flex-1 ${
                    i < reached - 1 ? "bg-brand-purple" : "bg-border-warm"
                  }`}
                />
              )}
            </div>
            <p className={`text-xs font-medium ${done ? "text-ink" : "text-muted-ink"}`}>
              {s.label}
            </p>
            {s.at && <p className="text-[11px] text-muted-ink">{fmtDate(s.at)}</p>}
          </li>
        );
      })}
    </ol>
  );
}

function MyOrdersPage() {
  const [orders, setOrders] = useState<MyMerchOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiFetch<{ success: boolean; orders: MyMerchOrder[] }>("/api/merch-orders/mine")
      .then((res) => {
        if (!cancelled) setOrders(res.orders ?? []);
      })
      .catch(() => {
        if (!cancelled) setError("Couldn't load your orders");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function markReceived(orderId: string) {
    setBusyId(orderId);
    try {
      await apiFetch(`/api/merch-orders/${orderId}/received`, { method: "PATCH" });
      setOrders((prev) =>
        prev
          ? prev.map((o) =>
              o._id === orderId
                ? {
                    ...o,
                    fulfillmentStatus: "delivered" as const,
                    deliveredAt: new Date().toISOString(),
                  }
                : o,
            )
          : prev,
      );
      setConfirmingId(null);
      toast.success("Thanks! Your order is marked as delivered.");
    } catch (err) {
      toast.error(
        (err as { message?: string })?.message ?? "Couldn't update your order. Try again.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl text-ink sm:text-4xl">My Orders</h1>
      <p className="mt-2 text-sm text-muted-ink">
        Track your shop orders from payment to pickup or delivery.
      </p>

      {loading && (
        <div className="mt-8 rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          Loading your orders…
        </div>
      )}

      {!loading && error && (
        <div className="mt-8 rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          {error}
        </div>
      )}

      {!loading && !error && orders && orders.length === 0 && (
        <div className="mt-8 flex flex-col items-center gap-3 rounded-2xl border border-border-warm bg-surface p-10 text-center">
          <Package className="h-10 w-10 text-muted-ink" strokeWidth={1.5} />
          <p className="font-medium text-ink">No shop orders yet</p>
          <p className="text-sm text-muted-ink">
            When you buy from an event shop, you'll be able to follow your order here.
          </p>
          <Link to="/events" className="mt-2">
            <Button>Browse events</Button>
          </Link>
        </div>
      )}

      {!loading && !error && orders && orders.length > 0 && (
        <div className="mt-8 flex flex-col gap-5">
          {orders.map((order) => (
            <div
              key={order._id}
              className="flex flex-col gap-4 rounded-2xl border border-border-warm bg-surface p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-medium text-ink">{order.event?.title ?? "Event"}</p>
                  <p className="text-xs text-muted-ink">
                    Ordered {fmtDate(order.paidAt)}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-brand-purple/10 px-3 py-1 text-xs font-medium text-brand-purple">
                  {statusLabel(order)}
                </span>
              </div>

              <div className="border-t border-border-warm pt-3 text-sm text-ink">
                {order.items.map((line, i) => (
                  <p key={i}>
                    {line.quantity}× {line.itemName}
                    {line.variantLabel ? ` (${line.variantLabel})` : ""}
                  </p>
                ))}
                <p className="mt-1 font-semibold">{naira(koboToNaira(order.totalAmount))}</p>
              </div>

              <Timeline order={order} />

              {order.fulfillmentMode === "pickup" && order.fulfillmentStatus === "pending" && (
                <div className="rounded-lg border border-border-warm p-3 text-center">
                  <p className="text-xs text-muted-ink">
                    Show this code at the event to collect your items
                  </p>
                  <p className="mt-1 font-mono text-2xl font-semibold tracking-[0.3em] text-ink">
                    {order.pickupCode}
                  </p>
                </div>
              )}

              {order.fulfillmentMode === "ship" && order.fulfillmentStatus === "pending" && (
                <p className="text-sm text-muted-ink">
                  The organizer hasn't shipped your order yet. We'll email you when it's on its
                  way.
                </p>
              )}

              {order.fulfillmentMode === "ship" && order.trackingNumber && (
                <p className="text-sm text-ink">
                  Tracking number: <span className="font-mono">{order.trackingNumber}</span>
                </p>
              )}

              {order.fulfillmentMode === "ship" && order.fulfillmentStatus === "shipped" && (
                <div className="rounded-lg border border-border-warm p-3">
                  {confirmingId === order._id ? (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm text-ink">
                        Have you received all the items in this order?
                      </p>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => markReceived(order._id)}
                          disabled={busyId === order._id}
                        >
                          Yes, I received it
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setConfirmingId(null)}
                          disabled={busyId === order._id}
                        >
                          Not yet
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm text-muted-ink">
                        Got your order? Let us know so it shows as delivered.
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setConfirmingId(order._id)}
                      >
                        I received my order
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {order.fulfillmentMode === "ship" && order.shippingAddress && (
                <div className="rounded-lg border border-border-warm p-3 text-sm text-muted-ink">
                  <p>
                    {order.shippingAddress.fullName} · {order.shippingAddress.phone}
                  </p>
                  <p>
                    {order.shippingAddress.address}, {order.shippingAddress.city},{" "}
                    {order.shippingAddress.state}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
