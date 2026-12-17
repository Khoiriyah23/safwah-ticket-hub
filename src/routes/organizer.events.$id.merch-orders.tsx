import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, naira, koboToNaira, type OrganizerEventsResponse } from "@/lib/api";
import { downloadCsv, fileSlug, phoneCell, type CsvCell } from "@/lib/csv";

export const Route = createFileRoute("/organizer/events/$id/merch-orders")({
  head: () => ({ meta: [{ title: "Shop Orders · Safwah" }] }),
  component: MerchOrdersPage,
});

type OrderItem = {
  itemName: string;
  variantLabel?: string;
  quantity: number;
  subtotal: number;
};

type MerchOrder = {
  _id: string;
  buyerSnapshot: { fullName: string; email: string };
  items: OrderItem[];
  subtotal: number;
  totalAmount: number;
  fulfillmentMode: "pickup" | "ship";
  fulfillmentStatus: "pending" | "fulfilled" | "shipped" | "delivered";
  trackingNumber: string | null;
  shippingAddress?: {
    fullName: string;
    phone: string;
    address: string;
    city: string;
    state: string;
  };
  paidAt: string | null;
};

function statusLabel(status: MerchOrder["fulfillmentStatus"], mode: MerchOrder["fulfillmentMode"]) {
  if (status === "pending") return mode === "ship" ? "Awaiting shipment" : "Awaiting pickup";
  if (status === "fulfilled") return "Picked up";
  if (status === "shipped") return "Shipped";
  return "Delivered";
}

function MerchOrdersPage() {
  const { id } = Route.useParams();
  const [orders, setOrders] = useState<MerchOrder[]>([]);
  const [eventTitle, setEventTitle] = useState("Event");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    setLoading(true);
    setError(false);
    Promise.all([
      apiFetch<{ success: boolean; orders: MerchOrder[] }>(
        `/api/organizers/events/${id}/merch-orders`,
      ),
      apiFetch<OrganizerEventsResponse>("/api/organizers/events").catch(() => null),
    ])
      .then(([res, evs]) => {
        setOrders(res.orders);
        const match = evs?.events?.find((e) => e._id === id);
        if (match) setEventTitle(match.title);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [id]);

  const stamp = new Date().toISOString().slice(0, 10);
  const fileBase = `${fileSlug(eventTitle)}-shop`;

  function when(iso: string | null): string {
    if (!iso) return "";
    const d = new Date(iso);
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  // Full list, one row per order: for fulfilment
  function exportOrders() {
    const rows: CsvCell[][] = [
      [
        "Order code",
        "Paid at",
        "Buyer name",
        "Buyer email",
        "Items",
        "Total (NGN)",
        "Delivery",
        "Status",
        "Tracking number",
        "Ship to",
        "Phone",
        "Address",
        "City",
        "State",
      ],
      ...orders.map((o): CsvCell[] => [
        o._id.slice(-6).toUpperCase(),
        when(o.paidAt),
        o.buyerSnapshot.fullName,
        o.buyerSnapshot.email,
        o.items
          .map((l) => `${l.quantity}x ${l.itemName}${l.variantLabel ? ` (${l.variantLabel})` : ""}`)
          .join("; "),
        Number((o.subtotal / 100).toFixed(2)),
        Number((o.totalAmount / 100).toFixed(2)),
        o.fulfillmentMode === "ship" ? "Shipping" : "Pickup",
        statusLabel(o.fulfillmentStatus, o.fulfillmentMode),
        o.trackingNumber ?? "",
        o.shippingAddress?.fullName ?? "",
        phoneCell(o.shippingAddress?.phone),
        o.shippingAddress?.address ?? "",
        o.shippingAddress?.city ?? "",
        o.shippingAddress?.state ?? "",
      ]),
    ];
    downloadCsv(`${fileBase}-orders-${stamp}.csv`, rows);
  }

  // Units and revenue per product, no buyer details: safe to share widely
  function exportSummary() {
    const lines = new Map<
      string,
      { product: string; option: string; units: number; revenue: number }
    >();
    for (const o of orders) {
      for (const l of o.items) {
        const key = `${l.itemName}||${l.variantLabel ?? ""}`;
        const row = lines.get(key) ?? {
          product: l.itemName,
          option: l.variantLabel ?? "",
          units: 0,
          revenue: 0,
        };
        row.units += l.quantity;
        row.revenue += l.subtotal;
        lines.set(key, row);
      }
    }
    const list = [...lines.values()].sort((a, b) => b.units - a.units);
    const totalUnits = list.reduce((s, r) => s + r.units, 0);
    const totalRevenue = list.reduce((s, r) => s + r.revenue, 0);
    const rows: CsvCell[][] = [
      ["Product", "Option", "Units sold", "Revenue (NGN)"],
      ...list.map((r): CsvCell[] => [
        r.product,
        r.option,
        r.units,
        Number((r.revenue / 100).toFixed(2)),
      ]),
      ["Total", "", totalUnits, Number((totalRevenue / 100).toFixed(2))],
    ];
    downloadCsv(`${fileBase}-sales-summary-${stamp}.csv`, rows);
  }

  async function markStatus(order: MerchOrder, status: "fulfilled" | "shipped" | "delivered") {
    setBusyId(order._id);
    try {
      const trackingNumber = status === "shipped" ? trackingDrafts[order._id] : undefined;
      const resp = await apiFetch<{ order: MerchOrder }>(
        `/api/organizers/merch-orders/${order._id}/fulfill`,
        {
          method: "PATCH",
          body: JSON.stringify({ status, trackingNumber }),
        },
      );
      setOrders((prev) => prev.map((o) => (o._id === order._id ? resp.order : o)));
      toast.success(
        status === "shipped"
          ? "Marked as shipped"
          : status === "delivered"
            ? "Marked as delivered"
            : "Marked as picked up",
      );
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Could not update order.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          to="/organizer"
          className="inline-flex items-center gap-1 text-sm text-muted-ink hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" /> My Events
        </Link>
      </div>

      <div>
        <h1 className="font-display text-3xl text-ink sm:text-4xl">{eventTitle}</h1>
        <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted-ink">
          Shop orders
        </p>
        {orders.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" className="gap-2" onClick={exportOrders}>
              <Download className="h-4 w-4" /> Download orders
            </Button>
            <Button size="sm" variant="outline" className="gap-2" onClick={exportSummary}>
              <Download className="h-4 w-4" /> Sales summary
            </Button>
          </div>
        )}
      </div>

      {loading && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          Loading orders…
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          Couldn't load shop orders.
        </div>
      )}

      {!loading && !error && orders.length === 0 && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          No paid shop orders yet.
        </div>
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="flex flex-col gap-4">
          {orders.map((order) => (
            <div
              key={order._id}
              className="flex flex-col gap-3 rounded-2xl border border-border-warm bg-surface p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-medium text-ink">{order.buyerSnapshot.fullName}</p>
                  <p className="text-sm text-muted-ink">{order.buyerSnapshot.email}</p>
                  <p className="mt-1 font-mono text-xs text-muted-ink">
                    Order code: {order._id.slice(-6).toUpperCase()}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-brand-purple/10 px-3 py-1 text-xs font-medium text-brand-purple">
                  {statusLabel(order.fulfillmentStatus, order.fulfillmentMode)}
                </span>
              </div>

              <div className="border-t border-border-warm pt-3 text-sm text-ink">
                {order.items.map((line, i) => (
                  <p key={i}>
                    {line.quantity}× {line.itemName}
                    {line.variantLabel ? ` (${line.variantLabel})` : ""}
                  </p>
                ))}
                <p className="mt-1 font-semibold">{naira(koboToNaira(order.subtotal))}</p>
              </div>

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

              {order.fulfillmentStatus === "pending" && (
                <div className="flex items-center gap-2 border-t border-border-warm pt-3">
                  {order.fulfillmentMode === "pickup" ? (
                    <Button
                      size="sm"
                      onClick={() => markStatus(order, "fulfilled")}
                      disabled={busyId === order._id}
                    >
                      Mark Picked Up
                    </Button>
                  ) : (
                    <>
                      <Input
                        placeholder="Tracking number (optional)"
                        className="max-w-[220px]"
                        value={trackingDrafts[order._id] ?? ""}
                        onChange={(e) =>
                          setTrackingDrafts((prev) => ({ ...prev, [order._id]: e.target.value }))
                        }
                      />
                      <Button
                        size="sm"
                        onClick={() => markStatus(order, "shipped")}
                        disabled={busyId === order._id}
                      >
                        Mark Shipped
                      </Button>
                    </>
                  )}
                </div>
              )}

              {order.fulfillmentStatus === "shipped" && (
                <div className="flex items-center justify-between gap-3 border-t border-border-warm pt-3">
                  {order.trackingNumber ? (
                    <p className="text-xs text-muted-ink">Tracking: {order.trackingNumber}</p>
                  ) : (
                    <span />
                  )}
                  <Button
                    size="sm"
                    onClick={() => markStatus(order, "delivered")}
                    disabled={busyId === order._id}
                  >
                    Mark Delivered
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
