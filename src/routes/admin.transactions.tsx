import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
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

  useEffect(() => {
    fetchTransactions();
  }, [statusFilter]);

  async function fetchTransactions() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      params.set("limit", "50");
      const res = await apiFetch<{ orders: Transaction[]; total: number }>(
        `/api/admin/transactions?${params.toString()}`
      );
      setOrders(res.orders);
      setTotal(res.total);
    } catch {
      toast.error("Failed to load transactions.");
    } finally {
      setLoading(false);
    }
  }

  function handleExportCsv() {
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
    const rows = orders.map((o) => [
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
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `safwah-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-ink">Transactions</h1>
          <p className="mt-1 text-sm text-muted-ink">{total} total orders</p>
        </div>
        <Button size="sm" variant="outline" onClick={handleExportCsv} disabled={orders.length === 0}>
          <Download className="mr-2 h-4 w-4" />
          Export CSV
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
                : "border-border-warm text-muted-ink hover:border-ink hover:text-ink"
            )}
          >
            {s || "All"}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-border-warm" />
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[--hairline] bg-surface shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-navy-050 text-left">
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">Type</th>
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">Event / Organizer</th>                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">Buyer</th>
                <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">Organizer Due</th>
                <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">Platform Fee</th>
                <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">Total Charged</th>
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">Status</th>
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">Date</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                                <tr key={order._id} className="h-[52px] border-b border-[--hairline] last:border-0 hover:bg-navy-025">
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "inline-block rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider",
                        order.type === "package" ? "bg-sage/15 text-sage" : "bg-brand-purple/15 text-brand-purple",
                      )}
                    >
                      {order.type === "package" ? "Invitation" : "Ticket"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-mediumtext-ink">{order.event?.title ?? "—"}</p>
                    <p className="text-xs text-muted-ink">{order.event?.organizer?.fullName ?? "—"}</p>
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
    </div>
  );
}