import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";
import { downloadCsv, phoneCell, type CsvCell } from "@/lib/csv";

export const Route = createFileRoute("/organizer/transactions")({
  head: () => ({ meta: [{ title: "Transactions · Safwah" }] }),
  component: TransactionsPage,
});

type TxnItem = {
  tierName: string;
  quantity: number;
  groupSize: number;
  subtotal: number;
};

type Txn = {
  _id: string;
  event: string;
  eventTitle: string;
  buyerSnapshot: { fullName: string; email: string; phone?: string };
  items: TxnItem[];
  subtotal: number; // kobo: what the organizer sold
  status: "paid" | "refunded";
  paidAt: string | null;
};

type EventOption = { _id: string; title: string };

type ListResp = {
  orders: Txn[];
  total: number;
  page: number;
  totalPages: number;
  stats: { sales: number; refunded: number };
  events: EventOption[];
};

const STATUS_OPTIONS = [
  { value: "", label: "Paid and refunded" },
  { value: "paid", label: "Paid" },
  { value: "refunded", label: "Refunded" },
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

function code(id: string): string {
  return id.slice(-6).toUpperCase();
}

function itemsText(t: Txn): string {
  return t.items
    .map((i) => `${i.quantity}x ${i.tierName}${i.groupSize > 1 ? ` (group of ${i.groupSize})` : ""}`)
    .join("; ");
}

function TransactionsPage() {
  const [rows, setRows] = useState<Txn[]>([]);
  const [events, setEvents] = useState<EventOption[]>([]);
  const [stats, setStats] = useState({ sales: 0, refunded: 0 });
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [eventId, setEventId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [exporting, setExporting] = useState(false);

  const hasFilters = !!(debouncedSearch || status || eventId || from || to);

  function buildQuery(pageNum: number, limit: number): string {
    const params = new URLSearchParams({ page: String(pageNum), limit: String(limit) });
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (status) params.set("status", status);
    if (eventId) params.set("eventId", eventId);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    return params.toString();
  }

  function clearFilters() {
    setSearch("");
    setDebouncedSearch("");
    setStatus("");
    setEventId("");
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
  }, [debouncedSearch, status, eventId, from, to, pageSize]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    apiFetch<ListResp>(`/api/organizers/transactions?${buildQuery(page, pageSize)}`)
      .then((res) => {
        if (cancelled) return;
        setRows(res.orders);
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
  }, [page, pageSize, debouncedSearch, status, eventId, from, to]);

  // Every transaction matching the current filters, not just the visible page
  async function fetchAll(): Promise<Txn[]> {
    const all: Txn[] = [];
    for (let p = 1; p <= 50; p++) {
      const res = await apiFetch<ListResp>(`/api/organizers/transactions?${buildQuery(p, 100)}`);
      all.push(...res.orders);
      if (p >= res.totalPages) break;
    }
    return all;
  }

  async function exportCsv() {
    setExporting(true);
    try {
      const all = await fetchAll();
      if (all.length === 0) {
        toast.info("No transactions to download.");
        return;
      }
      const data: CsvCell[][] = [
        [
          "Code", "Event", "Paid at", "Buyer name", "Buyer email", "Phone",
          "Tickets", "Amount (NGN)", "Status",
        ],
        ...all.map((t): CsvCell[] => [
          code(t._id),
          t.eventTitle,
          when(t.paidAt),
          t.buyerSnapshot.fullName,
          t.buyerSnapshot.email,
          phoneCell(t.buyerSnapshot.phone),
          itemsText(t),
          Number((t.subtotal / 100).toFixed(2)),
          t.status === "paid" ? "Paid" : "Refunded",
        ]),
      ];
      downloadCsv(`transactions-${new Date().toISOString().slice(0, 10)}.csv`, data);
    } catch {
      toast.error("Could not prepare the download. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-ink sm:text-4xl">Transactions</h1>
          <p className="mt-1 text-sm text-muted-ink">Ticket sales across all your events.</p>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="gap-2"
          onClick={exportCsv}
          disabled={exporting || total === 0}
        >
          <Download className="h-4 w-4" />
          {exporting ? "Preparing…" : "Download transactions"}
        </Button>
      </div>

      {/* Summary tiles: they follow the filters below */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border-warm bg-surface p-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">
            Transactions
          </p>
          <p className="mt-1 font-display text-2xl text-ink">{total.toLocaleString()}</p>
        </div>
        <div className="rounded-2xl border border-border-warm bg-surface p-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">Sales</p>
          <p className="mt-1 font-display text-2xl text-ink">{money(stats.sales)}</p>
        </div>
        <div className="rounded-2xl border border-border-warm bg-surface p-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">Refunded</p>
          <p className="mt-1 font-display text-2xl text-ink">{money(stats.refunded)}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink" />
          <Input
            placeholder="Search name, email, ticket or code"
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
          <Button size="sm" variant="ghost" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>

      {error && (
        <p className="text-sm text-ember">Couldn't load your transactions. Please try again.</p>
      )}

      {!error && (
        <div className="overflow-x-auto rounded-2xl border border-border-warm bg-surface">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-border-warm font-mono text-[10px] uppercase tracking-widest text-muted-ink">
                <th className="px-4 py-3 font-normal">Code</th>
                <th className="px-4 py-3 font-normal">Buyer</th>
                <th className="px-4 py-3 font-normal">Event</th>
                <th className="px-4 py-3 font-normal">Tickets</th>
                <th className="px-4 py-3 text-right font-normal">Amount</th>
                <th className="px-4 py-3 font-normal">Status</th>
                <th className="px-4 py-3 font-normal">Paid</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted-ink">
                    Loading…
                  </td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted-ink">
                    {hasFilters
                      ? "No transactions match these filters."
                      : "No ticket sales yet. They'll show up here as people buy."}
                  </td>
                </tr>
              )}
              {!loading &&
                rows.map((t) => (
                  <tr key={t._id} className="border-b border-border-warm last:border-0">
                    <td className="px-4 py-3 font-mono text-xs text-muted-ink">{code(t._id)}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{t.buyerSnapshot.fullName}</p>
                      <p className="text-xs text-muted-ink">{t.buyerSnapshot.email}</p>
                    </td>
                    <td className="px-4 py-3 text-ink">{t.eventTitle}</td>
                    <td className="px-4 py-3 text-ink">{itemsText(t)}</td>
                    <td className="px-4 py-3 text-right font-medium text-ink">{money(t.subtotal)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          "rounded-full px-2 py-0.5 text-xs " +
                          (t.status === "paid"
                            ? "bg-sage/10 text-sage"
                            : "bg-amber-50 text-amber-700")
                        }
                      >
                        {t.status === "paid" ? "Paid" : "Refunded"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-ink">{when(t.paidAt)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Paging */}
      {!error && total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-ink">
          <label className="flex items-center gap-2">
            Rows per page
            <select
              className={selectClass}
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
            >
              {[10, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span>
              Page {page} of {totalPages}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
