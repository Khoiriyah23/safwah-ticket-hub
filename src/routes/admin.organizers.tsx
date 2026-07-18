import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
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
  totalEventsCreated: number;
  totalTicketsSold: number;
  createdAt: string;
  user: {
    fullName: string;
    email: string;
    createdAt: string;
  };
  paystack: {
    accountName: string;
    bankCode: string;
    isVerified: boolean;
  };
};

function AdminOrganizersPage() {
  const [organizers, setOrganizers] = useState<OrganizerProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"" | "true" | "false">("");
  const [total, setTotal] = useState(0);

  useEffect(() => {
    fetchOrganizers();
  }, [filter]);

  async function fetchOrganizers() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filter !== "") params.set("isApproved", filter);
      const res = await apiFetch<{ organizers: OrganizerProfile[]; total: number }>(
        `/api/admin/organizers?${params.toString()}`
      );
      setOrganizers(res.organizers);
      setTotal(res.total);
    } catch {
      toast.error("Failed to load organizers.");
    } finally {
      setLoading(false);
    }
  }

  async function handleApproval(id: string, isApproved: boolean) {
    try {
      await apiFetch(`/api/admin/organizers/${id}/approve`, {
        method: "PATCH",
        body: JSON.stringify({ isApproved }),
      });
      toast.success(`Organizer ${isApproved ? "approved" : "rejected"}.`);
      setOrganizers((prev) =>
        prev.map((o) => (o._id === id ? { ...o, isApproved } : o))
      );
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl text-ink">Organizers</h1>
        <p className="mt-1 text-sm text-muted-ink">{total} total organizer profiles</p>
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
                : "border-border-warm text-muted-ink hover:border-ink hover:text-ink"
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
        <div className="overflow-x-auto rounded-2xl border border-border-warm bg-surface">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border-warm text-left">
                <th className="px-4 py-3 font-medium text-muted-ink">Organizer</th>
                <th className="px-4 py-3 font-medium text-muted-ink">Organization</th>
                <th className="px-4 py-3 font-medium text-muted-ink">Bank</th>
                <th className="px-4 py-3 font-medium text-muted-ink">Events</th>
                <th className="px-4 py-3 font-medium text-muted-ink">Status</th>
                <th className="px-4 py-3 font-medium text-muted-ink">Actions</th>
              </tr>
            </thead>
            <tbody>
              {organizers.map((org) => (
                <tr key={org._id} className="border-b border-border-warm last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{org.user?.fullName}</p>
                    <p className="text-xs text-muted-ink">{org.user?.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-ink">{org.organizationName}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs text-ink">{org.paystack?.accountName}</p>
                    <span className={cn(
                      "text-[10px] font-mono uppercase",
                      org.paystack?.isVerified ? "text-sage" : "text-ember"
                    )}>
                      {org.paystack?.isVerified ? "Verified ✓" : "Unverified"}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink">
                    {org.totalEventsCreated}
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn(
                      "rounded-full px-2 py-0.5 text-xs font-medium",
                      org.isApproved
                        ? "bg-sage/10 text-sage"
                        : "bg-amber-100 text-amber-700"
                    )}>
                      {org.isApproved ? "Approved" : "Pending"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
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
                    </div>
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