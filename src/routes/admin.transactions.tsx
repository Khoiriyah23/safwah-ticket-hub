import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { downloadCsv } from "@/lib/csv";
import { Button } from "@/components/ui/button";
import { apiFetch, naira } from "@/lib/api";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/StatusBadge";

export const Route = createFileRoute("/admin/transactions")({
  head: () => ({ meta: [{ title: "Transactions · Admin · Safwah" }] }),
  component: AdminTransactionsPage,
});

type Transaction = {
  _id: string;
  type: "ticket" | "package";
  event: { title: string; organizer: { fullName: string; email: string } } | null;
  buyer: { fullName: string; email: string } | null;
  subtotal: number;
  platformFee: number;
  paystackFee: number;
  totalAmount: number;
  status: "pending" | "paid" | "cancelled" | "refunded" | "failed";
  paystackReference?: string;
  createdAt: string;
};

// const statusStyle: Record<string, string> = {
//   paid: "bg-sage/10 text-sage",
//   pending: "bg-amber-50 text-amber-700",
//   failed: "bg-ember/10 text-ember",
//   cancelled: "bg-muted-ink/10 text-muted-ink",
//   refunded: "bg-muted-ink/10 text-muted-ink",
// };

function AdminTransactionsPage() {
  const [orders, setOrders] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [totalPages, setTotalPages] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  // Any filter change goes back to the first page
  useEffect(() => {
    setPage(1);
  }, [statusFilter, pageSize, from, to]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(pageSize) });
        if (statusFilter) params.set("status", statusFilter);
        applyDates(params);
        const res = await apiFetch<{ orders: Transaction[]; total: number }>(
          `/api/admin/transactions?${params.toString()}`,
        );
        if (cancelled) return;
        setOrders(res.orders);
        setTotal(res.total);
        setTotalPages(Math.max(1, Math.ceil(res.total / pageSize)));
      } catch {
        if (!cancelled) toast.error("Failed to load transactions.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [page, pageSize, statusFilter, from, to]);

  // Dates are calendar days in Nigeria (UTC+1, no daylight saving)
  function applyDates(params: URLSearchParams) {
    if (from) params.set("dateFrom", `${from}T00:00:00+01:00`);
    if (to) params.set("dateTo", `${to}T23:59:59.999+01:00`);
  }

  // Every transaction matching the current filters, not just the visible page
  async function fetchAllForExport(): Promise<Transaction[]> {
    const all: Transaction[] = [];
    for (let p = 1; p <= 50; p++) {
      const params = new URLSearchParams({ page: String(p), limit: "200" });
      if (statusFilter) params.set("status", statusFilter);
      applyDates(params);
      const res = await apiFetch<{ orders: Transaction[]; total: number }>(
        `/api/admin/transactions?${params.toString()}`,
      );
      all.push(...res.orders);
      if (p * 200 >= res.total) break;
    }
    return all;
  }

  async function handleExportCsv() {
    setExporting(true);
    let all: Transaction[] = [];
    try {
      all = await fetchAllForExport();
    } catch {
      toast.error("Could not prepare the export. Please try again.");
      return;
    } finally {
      setExporting(false);
    }
    if (all.length === 0) {
      toast.info("Nothing to export.");
      return;
    }
    const headers = [
      "Date",
      "Event",
      "Organizer",
      "Buyer",
      "Ticket Subtotal (NGN)",
      "Platform Fee (NGN)",
      "Paystack Fee (NGN)",
      "Total Charged (NGN)",
      "Status",
      "Reference",
    ];
    const rows = all.map((o) => [
      new Date(o.createdAt).toISOString(),
      o.event?.title ?? "",
      o.event?.organizer?.fullName ?? "",
      o.buyer?.fullName ?? "",
      (o.subtotal / 100).toFixed(2),
      (o.platformFee / 100).toFixed(2),
      (o.paystackFee / 100).toFixed(2),
      (o.totalAmount / 100).toFixed(2),
      o.status,
      o.paystackReference ?? "",
    ]);
    downloadCsv(`safwah-transactions-${new Date().toISOString().slice(0, 10)}.csv`, [
      headers,
      ...rows,
    ]);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-ink">Transactions</h1>
          <p className="mt-1 text-sm text-muted-ink">{total} total orders</p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={handleExportCsv}
          disabled={orders.length === 0 || exporting}
        >
          <Download className="mr-2 h-4 w-4" />
          {exporting ? "Preparing…" : "Export CSV"}
        </Button>
      </div>

      <div className="flex flex-wrap gap-3">
        {["", "paid", "pending", "failed", "cancelled", "refunded"].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-medium capitalize transition-colors",
              statusFilter === s
                ? "border-ink bg-ink text-paper"
                : "border-border-warm text-muted-ink hover:border-ink hover:text-ink",
            )}
          >
            {s || "All"}
          </button>
        ))}
        <label className="flex items-center gap-2 text-xs text-muted-ink">
          From
          <input
            type="date"
            value={from}
            max={to || undefined}
            onChange={(e) => setFrom(e.target.value)}
            className="h-9 rounded-lg border border-border-warm bg-surface px-2 text-sm text-ink"
          />
        </label>
        <label className="flex items-center gap-2 text-xs text-muted-ink">
          To
          <input
            type="date"
            value={to}
            min={from || undefined}
            onChange={(e) => setTo(e.target.value)}
            className="h-9 rounded-lg border border-border-warm bg-surface px-2 text-sm text-ink"
          />
        </label>
        {(from || to) && (
          <button
            type="button"
            onClick={() => {
              setFrom("");
              setTo("");
            }}
            className="text-xs font-medium text-brand-purple underline"
          >
            Clear dates
          </button>
        )}
      </div>

      {loading && orders.length === 0 ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-border-warm" />
          ))}
        </div>
      ) : (
        <div
          className={cn(
            "overflow-hidden rounded-2xl border border-[--hairline] bg-surface shadow-sm transition-opacity",
            loading && "opacity-60",
          )}
        >
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-navy-050 text-left">
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Type
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Event / Organizer
                </th>{" "}
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Buyer
                </th>
                <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Organizer Due
                </th>
                <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Platform Fee
                </th>
                <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Total Charged
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Status
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Date
                </th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr
                  key={order._id}
                  className="h-[52px] border-b border-[--hairline] last:border-0 hover:bg-navy-025"
                >
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "inline-block rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider",
                        order.type === "package"
                          ? "bg-sage/15 text-sage"
                          : "bg-brand-purple/15 text-brand-purple",
                      )}
                    >
                      {order.type === "package" ? "Invitation" : "Ticket"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-mediumtext-ink">{order.event?.title ?? "—"}</p>
                    <p className="text-xs text-muted-ink">
                      {order.event?.organizer?.fullName ?? "—"}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-ink">{order.buyer?.fullName ?? "—"}</p>
                    <p className="text-xs text-muted-ink">{order.buyer?.email ?? ""}</p>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-ink [font-variant-numeric:tabular-nums]">
                    {naira(Math.round(order.subtotal / 100))}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-ink [font-variant-numeric:tabular-nums]">
                    {naira(Math.round(order.platformFee / 100))}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-ink [font-variant-numeric:tabular-nums]">
                    {naira(Math.round(order.totalAmount / 100))}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={order.status} />
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-ink">
                    {new Date(order.createdAt).toLocaleDateString("en-NG", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {total > 0 && (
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
