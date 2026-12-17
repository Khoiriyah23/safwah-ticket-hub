import { useEffect, useState } from "react";
import { apiFetch, naira } from "@/lib/api";
import { cn } from "@/lib/utils";

type Visitors = {
  visitors: { today: number; last7: number; last30: number; allTime: number };
  days: string[];
  daily: number[];
  topPages: { path: string; visitors: number }[];
};

type Sales = {
  days: string[];
  ticketSales: number[];
  shopSales: number[];
  funnel: { tickets: Record<string, number>; shop: Record<string, number> };
  topEvents: {
    eventId: string;
    title: string;
    organizer: string;
    ticketSales: number;
    shopSales: number;
    total: number;
    orders: number;
  }[];
  topOrganizers: { name: string; total: number; orders: number; events: number }[];
  recentOrders: {
    kind: "ticket" | "shop";
    buyer: string;
    item: string;
    quantity: number;
    amount: number;
    paidAt: string;
    event: string;
  }[];
};

const kobo = (n: number) => naira(Math.round(n / 100));
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

const CARD = "rounded-2xl border border-[--hairline] bg-surface shadow-sm";
const LABEL = "text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-ink";

const shortDay = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className={cn(CARD, "px-5 pt-5 pb-[18px]")}>
      <p className={LABEL}>{label}</p>
      <p className="mt-2 font-display text-3xl font-bold text-navy-900 [font-variant-numeric:tabular-nums]">
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted-ink">{hint}</p>}
    </div>
  );
}

function AxisLabels({ days }: { days: string[] }) {
  if (days.length === 0) return null;
  return (
    <div className="mt-2 flex justify-between text-[10px] text-muted-ink">
      <span>{shortDay(days[0])}</span>
      <span>{shortDay(days[Math.floor(days.length / 2)])}</span>
      <span>{shortDay(days[days.length - 1])}</span>
    </div>
  );
}

function Bars({
  days,
  values,
  format,
}: {
  days: string[];
  values: number[];
  format: (n: number) => string;
}) {
  const max = Math.max(1, ...values);
  return (
    <div>
      <div className="flex h-32 items-end gap-[3px]">
        {values.map((v, i) => (
          <div
            key={days[i]}
            title={`${shortDay(days[i])}: ${format(v)}`}
            className="flex h-full flex-1 items-end"
          >
            <div
              className="w-full rounded-t-sm bg-purple-600"
              style={{
                height: v > 0 ? `${Math.max(6, (v / max) * 100)}%` : "2px",
                opacity: v > 0 ? 1 : 0.25,
              }}
            />
          </div>
        ))}
      </div>
      <AxisLabels days={days} />
    </div>
  );
}

function StackedBars({
  days,
  tickets,
  shop,
}: {
  days: string[];
  tickets: number[];
  shop: number[];
}) {
  const max = Math.max(1, ...tickets.map((t, i) => t + (shop[i] ?? 0)));
  return (
    <div>
      <div className="flex h-40 items-end gap-[3px]">
        {tickets.map((t, i) => {
          const s = shop[i] ?? 0;
          return (
            <div
              key={days[i]}
              title={`${shortDay(days[i])}: tickets ${kobo(t)}, shop ${kobo(s)}`}
              className="flex h-full flex-1 flex-col justify-end"
            >
              {s > 0 && (
                <div className="w-full bg-purple-600" style={{ height: `${(s / max) * 100}%` }} />
              )}
              {t > 0 && (
                <div
                  className={cn("w-full bg-navy-900", s === 0 && "rounded-t-sm")}
                  style={{ height: `${(t / max) * 100}%` }}
                />
              )}
              {t + s === 0 && <div className="h-[2px] w-full bg-navy-900 opacity-25" />}
            </div>
          );
        })}
      </div>
      <AxisLabels days={days} />
      <div className="mt-3 flex gap-4 text-xs text-muted-ink">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-navy-900" /> Tickets
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-purple-600" /> Shop
        </span>
      </div>
    </div>
  );
}

function Funnel({ title, counts }: { title: string; counts: Record<string, number> }) {
  const paid = counts.paid ?? 0;
  const pending = counts.pending ?? 0;
  const lost = (counts.failed ?? 0) + (counts.cancelled ?? 0);
  const refunded = counts.refunded ?? 0;
  const total = paid + pending + lost + refunded;
  const rate = total > 0 ? Math.round((paid / total) * 100) : 0;

  const rows = [
    { name: "Paid", n: paid, color: "bg-navy-900" },
    { name: "Pending", n: pending, color: "bg-purple-600" },
    { name: "Failed / cancelled", n: lost, color: "bg-muted-ink" },
    ...(refunded > 0 ? [{ name: "Refunded", n: refunded, color: "bg-muted-ink" }] : []),
  ];

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-semibold text-navy-900">{title}</p>
        <p className="text-xs text-muted-ink">
          {total} started, <span className="font-semibold text-navy-900">{rate}%</span> paid
        </p>
      </div>
      <div className="mt-3 flex flex-col gap-2">
        {rows.map((r) => (
          <div key={r.name}>
            <div className="flex justify-between text-xs text-muted-ink">
              <span>{r.name}</span>
              <span className="[font-variant-numeric:tabular-nums]">{r.n}</span>
            </div>
            <div className="mt-1 h-2 w-full rounded-full bg-navy-050">
              <div
                className={cn("h-2 rounded-full", r.color)}
                style={{ width: total > 0 ? `${(r.n / total) * 100}%` : "0%" }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminSalesSection() {
  const [visitors, setVisitors] = useState<Visitors | null>(null);
  const [sales, setSales] = useState<Sales | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiFetch<Visitors>("/api/admin/stats/visitors"),
      apiFetch<Sales>("/api/admin/stats/sales"),
    ])
      .then(([v, s]) => {
        if (cancelled) return;
        setVisitors(v);
        setSales(s);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (failed) {
    return (
      <p className="rounded-2xl border border-[--hairline] bg-surface p-5 text-sm text-muted-ink">
        Could not load visitor and sales stats.
      </p>
    );
  }

  if (!visitors || !sales) {
    return <div className="h-48 animate-pulse rounded-2xl bg-navy-050" />;
  }

  const ticketTotal = sum(sales.ticketSales);
  const shopTotal = sum(sales.shopSales);
  const paidOrders = (sales.funnel.tickets.paid ?? 0) + (sales.funnel.shop.paid ?? 0);
  const startedOrders =
    Object.values(sales.funnel.tickets).reduce((a, b) => a + b, 0) +
    Object.values(sales.funnel.shop).reduce((a, b) => a + b, 0);
  const conversion = startedOrders > 0 ? Math.round((paidOrders / startedOrders) * 100) : 0;
  const hasSales = ticketTotal + shopTotal > 0;

  return (
    <div className="flex flex-col gap-7">
      {/* Visitors */}
      <section className="flex flex-col gap-4">
        <h2 className="font-display text-xl text-navy-900">Visitors</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Today" value={visitors.visitors.today} hint="unique visitors" />
          <StatCard label="Last 7 days" value={visitors.visitors.last7} />
          <StatCard label="Last 30 days" value={visitors.visitors.last30} />
          <StatCard
            label="All time"
            value={visitors.visitors.allTime}
            hint="since tracking began"
          />
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className={cn(CARD, "p-5 lg:col-span-2")}>
            <p className="mb-1 text-sm font-semibold text-navy-900">Visitors per day</p>
            <p className="mb-4 text-xs text-muted-ink">Last 30 days, unique visitors</p>
            <Bars days={visitors.days} values={visitors.daily} format={(n) => `${n} visitors`} />
          </div>
          <div className={cn(CARD, "p-5")}>
            <p className="mb-1 text-sm font-semibold text-navy-900">Top pages</p>
            <p className="mb-4 text-xs text-muted-ink">Last 30 days</p>
            {visitors.topPages.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-ink">No visits recorded yet.</p>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {visitors.topPages.map((p) => (
                  <li key={p.path} className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate text-navy-900" title={p.path}>
                      {p.path}
                    </span>
                    <span className="shrink-0 text-xs text-muted-ink [font-variant-numeric:tabular-nums]">
                      {p.visitors}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Shopping and sales */}
      <section className="flex flex-col gap-4">
        <h2 className="font-display text-xl text-navy-900">Shopping and sales</h2>
        <p className="-mt-2 text-xs text-muted-ink">
          Last 30 days. Sales are what organizers earn before platform and payment fees.
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Ticket sales" value={kobo(ticketTotal)} />
          <StatCard label="Shop sales" value={kobo(shopTotal)} />
          <StatCard label="Paid orders" value={paidOrders} hint="tickets and shop" />
          <StatCard
            label="Checkout success"
            value={`${conversion}%`}
            hint="paid of all orders started"
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className={cn(CARD, "p-5 lg:col-span-2")}>
            <p className="mb-1 text-sm font-semibold text-navy-900">Sales per day</p>
            <p className="mb-4 text-xs text-muted-ink">Tickets and shop together</p>
            {hasSales ? (
              <StackedBars days={sales.days} tickets={sales.ticketSales} shop={sales.shopSales} />
            ) : (
              <p className="py-12 text-center text-xs text-muted-ink">
                No sales in the last 30 days.
              </p>
            )}
          </div>
          <div className={cn(CARD, "flex flex-col gap-6 p-5")}>
            <Funnel title="Ticket orders" counts={sales.funnel.tickets} />
            <Funnel title="Shop orders" counts={sales.funnel.shop} />
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className={cn(CARD, "p-5")}>
            <p className="mb-4 text-sm font-semibold text-navy-900">Top organizers</p>
            {sales.topOrganizers.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-ink">No sales yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-[--hairline]">
                {sales.topOrganizers.map((o, i) => (
                  <li
                    key={`${o.name}-${i}`}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-navy-900">{o.name}</p>
                      <p className="text-xs text-muted-ink">
                        {o.events} event{o.events === 1 ? "" : "s"}, {o.orders} order
                        {o.orders === 1 ? "" : "s"}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold text-navy-900 [font-variant-numeric:tabular-nums]">
                      {kobo(o.total)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className={cn(CARD, "p-5")}>
            <p className="mb-4 text-sm font-semibold text-navy-900">Top events</p>
            {sales.topEvents.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-ink">No sales yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-[--hairline]">
                {sales.topEvents.map((e) => (
                  <li key={e.eventId} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-navy-900">{e.title}</p>
                      <p className="truncate text-xs text-muted-ink">
                        {e.organizer}, tickets {kobo(e.ticketSales)}, shop {kobo(e.shopSales)}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold text-navy-900 [font-variant-numeric:tabular-nums]">
                      {kobo(e.total)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className={cn(CARD, "p-5")}>
          <p className="mb-4 text-sm font-semibold text-navy-900">Recent paid orders</p>
          {sales.recentOrders.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-ink">No paid orders yet.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-[--hairline]">
              {sales.recentOrders.map((o, i) => (
                <li
                  key={`${o.paidAt}-${i}`}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                        o.kind === "ticket"
                          ? "bg-navy-050 text-navy-900"
                          : "bg-purple-050 text-purple-600",
                      )}
                    >
                      {o.kind === "ticket" ? "Ticket" : "Shop"}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm text-navy-900">
                        {o.buyer}
                        {o.item ? `, ${o.item}` : ""} x{o.quantity}
                      </p>
                      <p className="truncate text-xs text-muted-ink">
                        {o.event},{" "}
                        {new Date(o.paidAt).toLocaleString("en-NG", {
                          day: "numeric",
                          month: "short",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-navy-900 [font-variant-numeric:tabular-nums]">
                    {kobo(o.amount)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
