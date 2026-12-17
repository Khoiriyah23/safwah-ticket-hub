import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Users, Calendar, Ticket, TrendingUp } from "lucide-react";
import { apiFetch, naira } from "@/lib/api";
import { cn } from "@/lib/utils";
import { SparklineChart } from "@/components/SparklineChart";
import { RevenueOverTimeChart, TicketMixChart } from "@/components/AdminCharts";
import { AdminSalesSection } from "@/components/AdminSalesSection";

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [{ title: "Admin Dashboard · Safwah" }] }),
  component: AdminDashboard,
});

type Stats = {
  totalUsers: number;
  totalEvents: number;
  totalOrganizers: number;
  totalTickets: number;
  totalOrders: number;
  totalPlatformRevenue: number;
};

type Timeseries = {
  days: string[];
  users: number[];
  events: number[];
  revenue: number[];
  ticketsSold: number[];
  ticketMix: { type: string; count: number }[];
};

function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [timeseries, setTimeseries] = useState<Timeseries | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<{ stats: Stats }>("/api/admin/stats"),
      apiFetch<Timeseries>("/api/admin/stats/timeseries"),
    ])
      .then(([statsRes, tsRes]) => {
        setStats(statsRes.stats);
        setTimeseries(tsRes);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const cards = stats
    ? [
        {
          label: "Total Users",
          value: stats.totalUsers,
          icon: Users,
          hero: false,
          spark: timeseries?.users,
        },
        {
          label: "Total Events",
          value: stats.totalEvents,
          icon: Calendar,
          hero: false,
          spark: timeseries?.events,
        },
        {
          label: "Tickets Issued",
          value: stats.totalTickets,
          icon: Ticket,
          hero: false,
          spark: timeseries?.ticketsSold,
        },
        {
          label: "Platform Revenue",
          value: naira(Math.round(stats.totalPlatformRevenue / 100)),
          icon: TrendingUp,
          hero: true,
          spark: timeseries?.revenue,
        },
      ]
    : [];

  return (
    <div className="flex flex-col gap-7">
      <h1 className="font-display text-3xl text-navy-900 sm:text-4xl">Admin Dashboard</h1>

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-navy-050" />
          ))}
        </div>
      )}

      {!loading && stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className={cn(
                  "group relative flex flex-col gap-3 overflow-hidden rounded-2xl px-5 pt-5 pb-[18px] transition-[box-shadow,transform] duration-[180ms] hover:-translate-y-0.5",
                  card.hero
                    ? "bg-gradient-purple text-white shadow-lg"
                    : "border border-[--hairline] bg-surface shadow-sm hover:shadow-md",
                )}
              >
                <span
                  className={cn(
                    "absolute inset-x-0 top-0 h-[3px] opacity-0 transition-opacity duration-[180ms] group-hover:opacity-100",
                    card.hero ? "bg-white/40" : "bg-purple-600",
                  )}
                />
                <div className="flex items-center justify-between">
                  <p
                    className={cn(
                      "text-[11px] font-semibold uppercase tracking-[0.08em]",
                      card.hero ? "text-white/80" : "text-muted-ink",
                    )}
                  >
                    {card.label}
                  </p>
                  <span
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-[8px]",
                      card.hero ? "bg-white/15 text-white" : "bg-purple-050 text-purple-600",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <p
                  className={cn(
                    "font-display text-[32px] font-bold leading-[1.05] [font-variant-numeric:tabular-nums]",
                    card.hero ? "text-white" : "text-navy-900",
                  )}
                >
                  {card.value}
                </p>
                {card.spark && card.spark.some((v) => v > 0) && (
                  <div className={card.hero ? "text-white/70" : "text-purple-600"}>
                    <SparklineChart data={card.spark} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!loading && timeseries && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-[--hairline] bg-surface p-5 shadow-sm lg:col-span-2">
            <p className="mb-1 text-sm font-semibold text-navy-900">Revenue over time</p>
            <p className="mb-4 text-xs text-muted-ink">Last 30 days, platform fee earned</p>
            <RevenueOverTimeChart
              data={timeseries.days.map((d, i) => ({ date: d, revenue: timeseries.revenue[i] }))}
            />
          </div>
          <div className="rounded-2xl border border-[--hairline] bg-surface p-5 shadow-sm">
            <p className="mb-1 text-sm font-semibold text-navy-900">Ticket mix</p>
            <p className="mb-4 text-xs text-muted-ink">Paid vs. invitation, all time</p>
            {timeseries.ticketMix.length > 0 ? (
              <TicketMixChart data={timeseries.ticketMix} />
            ) : (
              <p className="py-16 text-center text-xs text-muted-ink">No paid orders yet.</p>
            )}
          </div>
        </div>
      )}

      <AdminSalesSection />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[--hairline] bg-surface px-5 pt-5 pb-[18px] shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-ink">
            Organizers
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-navy-900 [font-variant-numeric:tabular-nums]">
            {stats?.totalOrganizers ?? "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-[--hairline] bg-surface px-5 pt-5 pb-[18px] shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-ink">
            Paid Orders
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-navy-900 [font-variant-numeric:tabular-nums]">
            {stats?.totalOrders ?? "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-[--hairline] bg-surface px-5 pt-5 pb-[18px] shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-ink">
            Live URL
          </p>
          <p className="mt-2 text-sm font-medium text-purple-600">safwahtickets.com</p>
        </div>
      </div>
    </div>
  );
}
