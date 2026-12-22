import { createFileRoute } from "@tanstack/react-router";
import React from "react";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/organizers")({
  head: () => ({ meta: [{ title: "Organizers · Admin · Safwah" }] }),
  component: AdminOrganizersPage,
});

type OrganizerProfile = {
  _id: string;
  organizationName: string;
  isApproved: boolean;
  freeTierUnlimited?: boolean;
  totalEventsCreated: number;
  totalTicketsSold: number;
  createdAt: string;
  user: {
    _id: string;
    fullName: string;
    email: string;
    createdAt: string;
  } | null;
  paystack: {
    accountName: string;
    bankName?: string | null;
    bankCode: string;
    accountNumber?: string | null;
    subaccountCode?: string;
    /** We resolved their account name and created the subaccount. */
    isVerified: boolean;
    /**
     * Paystack's own verification, and the only one that decides whether
     * money actually reaches them. null means nobody has asked yet, which
     * is not the same as a refusal.
     */
    payoutVerified?: boolean | null;
    payoutCheckedAt?: string | null;
  };
};

type PayoutEvent = {
  eventId: string;
  title: string;
  status: string;
  createdAt: string;
  lastPaidAt: string | null;
  ticketsSold: number;
  amountDue: number;
  platformFee: number;
};

function AdminOrganizersPage() {
  const [organizers, setOrganizers] = useState<OrganizerProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"" | "true" | "false">("");
  const [total, setTotal] = useState(0);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [payoutDetail, setPayoutDetail] = useState<Record<string, PayoutEvent[]>>({});
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [recheck, setRecheck] = useState<{ busy: boolean; message: string | null }>({
    busy: false,
    message: null,
  });

  /**
   * Nothing tells us when Paystack changes its mind about an organizer, so
   * this is how the answer gets refreshed — after verifying subaccounts in
   * the Paystack dashboard, or any time this screen looks wrong.
   */
  async function recheckPayouts() {
    setRecheck({ busy: true, message: null });
    try {
      const res = await apiFetch<{ message: string }>("/api/admin/organizers/refresh-payouts", {
        method: "POST",
      });
      setRecheck({ busy: false, message: res.message });
      await fetchOrganizers();
    } catch (error) {
      setRecheck({
        busy: false,
        message: error instanceof Error ? error.message : "Could not reach Paystack",
      });
    }
  }

  useEffect(() => {
    fetchOrganizers();
  }, [filter]);

  async function fetchOrganizers() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filter !== "") params.set("isApproved", filter);
      const res = await apiFetch<{ organizers: OrganizerProfile[]; total: number }>(
        `/api/admin/organizers?${params.toString()}`,
      );
      setOrganizers(res.organizers);
      setTotal(res.total);
    } catch {
      toast.error("Failed to load organizers.");
    } finally {
      setLoading(false);
    }
  }

  async function handleTogglePayouts(userId: string) {
    if (expandedId === userId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(userId);
    if (!payoutDetail[userId]) {
      setPayoutLoading(true);
      try {
        const res = await apiFetch<{ events: PayoutEvent[] }>(
          `/api/admin/organizers/${userId}/payouts`,
        );
        setPayoutDetail((prev) => ({ ...prev, [userId]: res.events }));
      } catch {
        toast.error("Failed to load payout detail.");
      } finally {
        setPayoutLoading(false);
      }
    }
  }

  async function handleFreeTier(id: string, freeTierUnlimited: boolean) {
    try {
      await apiFetch(`/api/admin/organizers/${id}/free-tier`, {
        method: "PATCH",
        body: JSON.stringify({ freeTierUnlimited }),
      });
      toast.success(
        freeTierUnlimited
          ? "Organizer now has unlimited free events."
          : "Organizer is back on the standard free tier.",
      );
      setOrganizers((prev) => prev.map((o) => (o._id === id ? { ...o, freeTierUnlimited } : o)));
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed.");
    }
  }

  async function handleApproval(id: string, isApproved: boolean) {
    try {
      await apiFetch(`/api/admin/organizers/${id}/approve`, {
        method: "PATCH",
        body: JSON.stringify({ isApproved }),
      });
      toast.success(`Organizer ${isApproved ? "approved" : "rejected"}.`);
      setOrganizers((prev) => prev.map((o) => (o._id === id ? { ...o, isApproved } : o)));
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-ink">Organizers</h1>
          <p className="mt-1 text-sm text-muted-ink">{total} total organizer profiles</p>
        </div>
        <div className="text-right">
          <button
            onClick={recheckPayouts}
            disabled={recheck.busy}
            className="rounded-lg border border-border-warm px-3 py-1.5 text-xs font-medium text-muted-ink transition-colors hover:border-ink hover:text-ink disabled:opacity-50"
          >
            {recheck.busy ? "Asking Paystack…" : "Re-check payouts"}
          </button>
          {recheck.message && (
            <p className="mt-1 max-w-xs text-[11px] text-muted-ink">{recheck.message}</p>
          )}
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2">
        {(["", "true", "false"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
              filter === f
                ? "border-ink bg-ink text-paper"
                : "border-border-warm text-muted-ink hover:border-ink hover:text-ink",
            )}
          >
            {f === "" ? "All" : f === "true" ? "Approved" : "Pending"}
          </button>
        ))}
      </div>

      {/* Table */}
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
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Organizer
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Organization
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Bank
                </th>
                <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Events
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Status
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {organizers.map((org) => (
                <React.Fragment key={org._id}>
                  <tr className="h-[52px] border-b border-[--hairline] last:border-0 hover:bg-navy-025">
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{org.user?.fullName ?? "—"}</p>
                      <p className="text-xs text-muted-ink">
                        {org.user?.email ?? "No linked user account"}
                      </p>
                      {org.user?.createdAt && (
                        <p className="mt-0.5 text-[10px] font-mono uppercase text-muted-ink/70">
                          Joined{" "}
                          {new Date(org.user.createdAt).toLocaleDateString("en-NG", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-ink">{org.organizationName}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs text-ink">{org.paystack?.accountName}</p>
                      <p className="text-[11px] text-muted-ink">
                        {org.paystack?.bankName ??
                          (org.paystack?.bankCode
                            ? `Bank code ${org.paystack.bankCode}`
                            : "No bank on file")}
                        {org.paystack?.accountNumber ? ` · ${org.paystack.accountNumber}` : ""}
                      </p>
                      {org.paystack?.subaccountCode && (
                        <p className="font-mono text-[10px] text-muted-ink/70">
                          {org.paystack.subaccountCode}
                        </p>
                      )}
                      {/*
                        Paystack's verdict, not ours. The old badge read
                        our own isVerified — which only means we created
                        the subaccount — and showed a green tick beside an
                        organizer Paystack was refusing to settle to while
                        his money sat in a pending payout for three days.
                      */}
                      <span
                        className={cn(
                          "text-[10px] font-mono uppercase",
                          org.paystack?.payoutVerified === true && "text-sage",
                          org.paystack?.payoutVerified === false &&
                            "rounded bg-red-50 px-1 py-0.5 font-semibold text-red-700",
                          org.paystack?.payoutVerified == null && "text-muted-ink/70",
                        )}
                      >
                        {org.paystack?.payoutVerified === true && "Paystack will pay ✓"}
                        {org.paystack?.payoutVerified === false && "Paystack will not pay"}
                        {org.paystack?.payoutVerified == null && "Payout not checked"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-ink [font-variant-numeric:tabular-nums]">
                      {org.totalEventsCreated}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={org.isApproved ? "approved" : "pending"} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flexgap-2">
                        {org.user && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleTogglePayouts(org.user!._id)}
                          >
                            {expandedId === org.user._id ? "Hide Payouts" : "View Payouts"}
                          </Button>
                        )}
                        {!org.isApproved ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-sage/30 text-sage hover:bg-sage/5"
                            onClick={() => handleApproval(org._id, true)}
                          >
                            Approve
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-ember/30 text-ember hover:bg-ember/5"
                            onClick={() => handleApproval(org._id, false)}
                          >
                            Reject
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className={
                            org.freeTierUnlimited
                              ? "border-sage/30 text-sage hover:bg-sage/5"
                              : undefined
                          }
                          onClick={() => handleFreeTier(org._id, !org.freeTierUnlimited)}
                        >
                          {org.freeTierUnlimited ? "Unlimited ✓" : "Make Unlimited"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                  {org.user && expandedId === org.user._id && (
                    <tr className="border-b border-border-warm bg-ink/[0.02] last:border-0">
                      <td colSpan={6} className="px-4 py-3">
                        {payoutLoading && !payoutDetail[org.user._id] ? (
                          <p className="text-xs text-muted-ink">Loading payout history...</p>
                        ) : payoutDetail[org.user._id]?.length ? (
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="text-left text-muted-ink">
                                <th className="py-1 pr-4 font-medium">Event</th>
                                <th className="py-1 pr-4 font-medium">Created</th>
                                <th className="py-1 pr-4 font-medium">Status</th>
                                <th className="py-1 pr-4 font-medium">Tickets Sold</th>
                                <th className="py-1 pr-4 font-medium">Amount Due</th>
                                <th className="py-1 pr-4 font-medium">Platform Fee</th>
                                <th className="py-1 pr-4 font-medium">Last Payout</th>
                              </tr>
                            </thead>
                            <tbody>
                              {payoutDetail[org.user._id].map((ev) => (
                                <tr key={ev.eventId}>
                                  <td className="py-1 pr-4 text-ink">{ev.title}</td>
                                  <td className="py-1 pr-4 font-mono text-muted-ink">
                                    {new Date(ev.createdAt).toLocaleDateString("en-NG", {
                                      day: "numeric",
                                      month: "short",
                                      year: "numeric",
                                    })}
                                  </td>
                                  <td className="py-1 pr-4 capitalize text-muted-ink">
                                    {ev.status}
                                  </td>
                                  <td className="py-1 pr-4 font-mono text-ink">{ev.ticketsSold}</td>
                                  <td className="py-1 pr-4 font-mono text-ink">
                                    ₦{(ev.amountDue / 100).toLocaleString()}
                                  </td>
                                  <td className="py-1 pr-4 font-mono text-ink">
                                    ₦{(ev.platformFee / 100).toLocaleString()}
                                  </td>
                                  <td className="py-1 pr-4 font-mono text-muted-ink">
                                    {ev.lastPaidAt
                                      ? new Date(ev.lastPaidAt).toLocaleDateString("en-NG", {
                                          day: "numeric",
                                          month: "short",
                                          year: "numeric",
                                        })
                                      : "—"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        ) : (
                          <p className="text-xs text-muted-ink">
                            No paid orders for this organizer yet.
                          </p>
                        )}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
