import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Users, Calendar, Ticket, TrendingUp } from "lucide-react";
import { apiFetch, naira } from "@/lib/api";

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

function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ stats: Stats }>("/api/admin/stats")
      .then((res) => setStats(res.stats))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const cards = stats
    ? [
        { label: "Total Users", value: stats.totalUsers, icon: Users, color: "text-ink" },
        { label: "Total Events", value: stats.totalEvents, icon: Calendar, color: "text-sage" },
        { label: "Tickets Issued", value: stats.totalTickets, icon: Ticket, color: "text-ember" },
        { label: "Platform Revenue", value: naira(Math.round(stats.totalPlatformRevenue / 100)), icon: TrendingUp, color: "text-sage" },
      ]
    : [];

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl text-ink sm:text-4xl">Admin Dashboard</h1>

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-border-warm" />
          ))}
        </div>
      )}

      {!loading && stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.label} className="flex flex-col gap-3 rounded-2xl border border-border-warm bg-surface p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium uppercase tracking-widest text-muted-ink">
                    {card.label}
                  </p>
                  <Icon className={`h-4 w-4 ${card.color}`} />
                </div>
                <p className="font-display text-3xl font-bold text-ink">{card.value}</p>
              </div>
            );
          })}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border-warm bg-surface p-5">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-ink">Organizers</p>
          <p className="mt-2 font-display text-3xl font-bold text-ink">{stats?.totalOrganizers ?? "—"}</p>
        </div>
        <div className="rounded-2xl border border-border-warm bg-surface p-5">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-ink">Paid Orders</p>
          <p className="mt-2 font-display text-3xl font-bold text-ink">{stats?.totalOrders ?? "—"}</p>
        </div>
        <div className="rounded-2xl border border-border-warm bg-surface p-5">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-ink">Live URL</p>
          <p className="mt-2 text-sm font-medium text-ember">safwahtickets.com</p>
        </div>
      </div>
    </div>
  );
}