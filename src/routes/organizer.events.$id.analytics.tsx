import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import {
  apiFetch,
  formatEventDate,
  naira,
  type EventAnalytics,
} from "@/lib/api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/organizer/events/$id/analytics")({
  head: () => ({ meta: [{ title: "Event Analytics · Safwah" }] }),
  component: AnalyticsPage,
});

function AnalyticsPage() {
  const { id } = Route.useParams();
  const [data, setData] = useState<EventAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    apiFetch<{ success: boolean } & EventAnalytics | EventAnalytics>(
      `/api/organizers/events/${id}/analytics`,
    )
      .then((res) => {
        if (!cancelled) setData(res as EventAnalytics);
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
  }, [id]);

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

      {loading && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          Loading analytics…
        </div>
      )}

      {!loading && (error || !data) && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          Couldn't load analytics for this event.
        </div>
      )}

      {!loading && data && (
        <>
          <div>
            <h1 className="font-display text-3xl text-ink sm:text-4xl">
              {data.event.title}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-ink">
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-white",
                  data.event.status === "published" ? "bg-sage" : "bg-muted-ink",
                )}
              >
                {data.event.status}
              </span>
              <span>{formatEventDate(data.event.startDate)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <StatCard
              label="Tickets Sold"
              value={String(data.summary.totalIssued)}
            />
            <StatCard
              label="Checked In"
              value={String(data.summary.checkedInCount)}
              subtext={`${data.summary.checkInRate}%`}
            >
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-border-warm">
                <div
                  className="h-full bg-sage transition-all"
                  style={{ width: `${Math.min(data.summary.checkInRate, 100)}%` }}
                />
              </div>
            </StatCard>
            <StatCard
              label="Total Revenue"
              value={naira(Math.round(data.revenueStats.totalRevenue / 100))}
              subtext="excl. platform fees"
            />
            <StatCard
              label="Platform Fees"
              value={naira(
                Math.round(data.revenueStats.totalPlatformFees / 100),
              )}
              subtext={`₦150 × ${data.summary.totalIssued} tickets`}
            />
          </div>

          <div className="rounded-2xl border border-border-warm bg-surface p-5">
            <h2 className="font-display text-xl text-ink">Tickets by Tier</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[500px] text-left text-sm">
                <thead className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">
                  <tr>
                    <th className="pb-3 pr-4 font-normal">Tier Name</th>
                    <th className="pb-3 pr-4 font-normal">Issued</th>
                    <th className="pb-3 pr-4 font-normal">Checked In</th>
                    <th className="pb-3 font-normal">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(data.byTier).map(([name, t]) => (
                    <tr
                      key={name}
                      className="border-b border-border-warm text-ink"
                    >
                      <td className="py-3 pr-4">{name}</td>
                      <td className="py-3 pr-4">{t.issued}</td>
                      <td className="py-3 pr-4">{t.checkedIn}</td>
                      <td className="py-3">
                        {naira(Math.round(t.revenueKobo / 100))}
                      </td>
                    </tr>
                  ))}
                  <tr className="font-semibold text-ink">
                    <td className="py-3 pr-4">Total</td>
                    <td className="py-3 pr-4">{data.summary.totalIssued}</td>
                    <td className="py-3 pr-4">{data.summary.checkedInCount}</td>
                    <td className="py-3">
                      {naira(
                        Math.round(data.revenueStats.totalRevenue / 100),
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  subtext,
  children,
}: {
  label: string;
  value: string;
  subtext?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border-warm bg-surface p-5">
      <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">
        {label}
      </p>
      <p className="mt-2 font-display text-3xl text-ink">{value}</p>
      {subtext && (
        <p className="mt-1 text-xs text-muted-ink">{subtext}</p>
      )}
      {children}
    </div>
  );
}
