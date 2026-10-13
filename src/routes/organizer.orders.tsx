import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";
import { downloadCsv, phoneCell, type CsvCell } from "@/lib/csv";

export const Route = createFileRoute("/organizer/orders")({
  head: () => ({ meta: [{ title: "Shop Orders · Safwah" }] }),
  component: ShopOrdersPage,
});

type OrderItem = {
  itemName: string;
  variantLabel?: string;
  quantity: number;
  subtotal: number;
};

type ShopOrder = {
  _id: string;
  event: string;
  eventTitle: string;
  buyerSnapshot: { fullName: string; email: string; phone?: string };
  items: OrderItem[];
  subtotal: number; // kobo: what the organizer sold
  totalAmount: number; // kobo: what the buyer paid, fees included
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

type EventOption = { _id: string; title: string };

type ListResp = {
  orders: ShopOrder[];
  total: number;
  page: number;
  totalPages: number;
  stats: { awaiting: number; revenue: number };
  events: EventOption[];
};

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "pending", label: "Awaiting pickup / shipment" },
  { value: "fulfilled", label: "Picked up" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
];

const selectClass =
  "h-10 rounded-lg border border-border-warm bg-surface px-3 text-sm text-ink";

function money(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString("en-NG", {
    minimumFractionDigits: kobo % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

function when(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function orderCode(id: string): string {
  return id.slice(-6).toUpperCase();
}

function statusLabel(status: ShopOrder["fulfillmentStatus"], mode: ShopOrder["fulfillmentMode"]) {
  if (status === "pending") return mode === "ship" ? "Awaiting shipment" : "Awaiting pickup";
  if (status === "fulfilled") return "Picked up";
  if (status === "shipped") return "Shipped";
  return "Delivered";
}

function itemsText(order: ShopOrder): string {
  return order.items
    .map((l) => `${l.quantity}x ${l.itemName}${l.variantLabel ? ` (${l.variantLabel})` : ""}`)
    .join("; ");
}

function ShopOrdersPage() {
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [events, setEvents] = useState<EventOption[]>([]);
  const [stats, setStats] = useState({ awaiting: 0, revenue: 0 });
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [eventId, setEventId] = useState("");
  const [mode, setMode] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [reloadKey, setReloadKey] = useState(0);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [exporting, setExporting] = useState<"orders" | "summary" | null>(null);

  const hasFilters = !!(debouncedSearch || status || eventId || mode || from || to);

  function buildQuery(pageNum: number, limit: number): string {
    const params = new URLSearchParams({ page: String(pageNum), limit: String(limit) });
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (status) params.set("status", status);
    if (eventId) params.set("eventId", eventId);
    if (mode) params.set("mode", mode);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    return params.toString();
  }

  function clearFilters() {
    setSearch("");
    setDebouncedSearch("");
    setStatus("");
    setEventId("");
    setMode("");
    setFrom("");
    setTo("");
  }

  // Search as you type, after a short pause
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  // Any filter change goes back to the first page
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status, eventId, mode, from, to, pageSize]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    apiFetch<ListResp>(`/api/organizers/merch-orders?${buildQuery(page, pageSize)}`)
      .then((res) => {
        if (cancelled) return;
        setOrders(res.orders);
        setEvents(res.events);
        setStats(res.stats);
        setTotal(res.total);
        setTotalPages(Math.max(1, res.totalPages));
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, debouncedSearch, status, eventId, mode, from, to, reloadKey]);

  async function markStatus(order: ShopOrder, next: "fulfilled" | "shipped" | "delivered") {
    setBusyId(order._id);
    try {
      const trackingNumber = next === "shipped" ? trackingDrafts[order._id] : undefined;
      await apiFetch(`/api/organizers/merch-orders/${order._id}/fulfill`, {
        method: "PATCH",
        body: JSON.stringify({ status: next, trackingNumber }),
      });
      toast.success(
        next === "shipped"
          ? "Marked as shipped"
          : next === "delivered"
            ? "Marked as delivered"
            : "Marked as picked up",
      );
      setReloadKey((k) => k + 1);
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Could not update order.");
    } finally {
      setBusyId(null);
    }
  }

  // Every order matching the current filters, not just the visible page
  async function fetchAllOrders(): Promise<ShopOrder[]> {
    const all: ShopOrder[] = [];
    for (let p = 1; p <= 50; p++) {
      const res = await apiFetch<ListResp>(`/api/organizers/merch-orders?${buildQuery(p, 100)}`);
      all.push(...res.orders);
      if (p >= res.totalPages) break;
    }
    return all;
  }

  const stamp = () => new Date().toISOString().slice(0, 10);

  async function exportOrders() {
    setExporting("orders");
    try {
      const all = await fetchAllOrders();
      if (all.length === 0) {
        toast.info("No orders to download.");
        return;
      }
      const rows: CsvCell[][] = [
        [
          "Order code", "Event", "Paid at", "Buyer name", "Buyer email", "Items",
          "Items total (NGN)", "Buyer paid (NGN)", "Delivery", "Status", "Tracking number",
          "Ship to", "Phone", "Address", "City", "State",
        ],
        ...all.map((o): CsvCell[] => [
          orderCode(o._id),
          o.eventTitle,
          when(o.paidAt),
          o.buyerSnapshot.fullName,
          o.buyerSnapshot.email,
          itemsText(o),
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
      downloadCsv(`shop-orders-${stamp()}.csv`, rows);
    } catch {
      toast.error("Could not prepare the download. Please try again.");
    } finally {
      setExporting(null);
    }
  }

  // Units and revenue per product, no buyer details: safe to share widely
  async function exportSummary() {
    setExporting("summary");
    try {
      const all = await fetchAllOrders();
      if (all.length === 0) {
        toast.info("No orders to summarise.");
        return;
      }
      const lines = new Map<string, { product: string; option: string; units: number; revenue: number }>();
      for (const o of all) {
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
      downloadCsv(`shop-sales-summary-${stamp()}.csv`, rows);
    } catch {
      toast.error("Could not prepare the download. Please try again.");
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-ink sm:text-4xl">Shop orders</h1>
          <p className="mt-1 text-sm text-muted-ink">
            Every paid shop order across all your events.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            className="gap-2"
            onClick={exportOrders}
            disabled={exporting !== null || total === 0}
          >
            <Download className="h-4 w-4" />
            {exporting === "orders" ? "Preparing…" : "Download orders"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="gap-2"
            onClick={exportSummary}
            disabled={exporting !== null || total === 0}
          >
            <Download className="h-4 w-4" />
            {exporting === "summary" ? "Preparing…" : "Sales summary"}
          </Button>
        </div>
      </div>

      {/* Summary tiles: they follow the filters below */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border-warm bg-surface p-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">
            Awaiting action
          </p>
          <p className="mt-1 font-display text-2xl text-ink">{stats.awaiting}</p>
        </div>
        <div className="rounded-2xl border border-border-warm bg-surface p-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">Orders</p>
          <p className="mt-1 font-display text-2xl text-ink">{total.toLocaleString()}</p>
        </div>
        <div className="rounded-2xl border border-border-warm bg-surface p-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">
            Product sales
          </p>
          <p className="mt-1 font-display text-2xl text-ink">{money(stats.revenue)}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink" />
          <Input
            placeholder="Search name, email, product or order code"
            value={search}
            className="h-10 pl-9"
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className={selectClass} value={status} onChange={(e) => setStatus(e.target.value)}>
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select className={selectClass} value={eventId} onChange={(e) => setEventId(e.target.value)}>
          <option value="">All events</option>
          {events.map((ev) => (
            <option key={ev._id} value={ev._id}>
              {ev.title}
            </option>
          ))}
        </select>
        <select className={selectClass} value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="">Pickup and shipping</option>
          <option value="pickup">Pickup only</option>
          <option value="ship">Shipping only</option>
        </select>
        <label className="flex items-center gap-2 text-xs text-muted-ink">
          From
          <input
            type="date"
            className={selectClass}
            value={from}
            max={to || undefined}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 text-xs text-muted-ink">
          To
          <input
            type="date"
            className={selectClass}
            value={to}
            min={from || undefined}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-medium text-brand-purple underline"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* List */}
      {loading && orders.length === 0 && (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-border-warm" />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          Couldn't load shop orders.{" "}
          <button
            type="button"
            className="font-medium text-brand-purple underline"
            onClick={() => setReloadKey((k) => k + 1)}
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && orders.length === 0 && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          {hasFilters ? "No orders match your filters." : "No paid shop orders yet."}
        </div>
      )}

      {orders.length > 0 && !error && (
        <div className={loading ? "flex flex-col gap-4 opacity-60" : "flex flex-col gap-4"}>
          {orders.map((order) => (
            <div
              key={order._id}
              className="flex flex-col gap-3 rounded-2xl border border-border-warm bg-surface p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium text-ink">{order.buyerSnapshot.fullName}</p>
                  <p className="truncate text-sm text-muted-ink">{order.buyerSnapshot.email}</p>
                  <p className="mt-1 font-mono text-xs text-muted-ink">
                    {orderCode(order._id)} · {order.eventTitle || "Event"} · {when(order.paidAt)}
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
                <p className="mt-1 font-semibold">
                  {money(order.subtotal)}{" "}
                  <span className="text-xs font-normal text-muted-ink">
                    items · buyer paid {money(order.totalAmount)}
                  </span>
                </p>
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
                <div className="flex flex-wrap items-center gap-2 border-t border-border-warm pt-3">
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

      {/* Paging */}
      {total > 0 && !error && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-ink">
          <p>
            Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of{" "}
            {total.toLocaleString()}
          </p>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2">
              Rows
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="rounded-lg border border-border-warm bg-surface px-2 py-1 text-ink"
              >
                {[25, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </Button>
            <span>
              Page {page} of {totalPages}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
