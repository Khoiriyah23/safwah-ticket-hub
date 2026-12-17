import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { StatusBadge } from "@/components/StatusBadge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/users")({
  head: () => ({ meta: [{ title: "Users · Admin · Safwah" }] }),
  component: AdminUsersPage,
});

type User = {
  _id: string;
  fullName: string;
  email: string;
  role: "buyer" | "organizer" | "admin";
  isVerified: boolean;
  createdAt: string;
};

function AdminUsersPage() {
  const { confirm, ConfirmDialog } = useConfirmDialog();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [totalPages, setTotalPages] = useState(1);

  // Search as you type, after a short pause
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);

  // Any filter change goes back to the first page
  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, roleFilter, pageSize]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(pageSize) });
        if (roleFilter) params.set("role", roleFilter);
        if (debouncedQuery) params.set("search", debouncedQuery);
        const res = await apiFetch<{ users: User[]; total: number; totalPages: number }>(
          `/api/admin/users?${params.toString()}`,
        );
        if (cancelled) return;
        setUsers(res.users);
        setTotal(res.total);
        setTotalPages(Math.max(1, res.totalPages ?? 1));
      } catch {
        if (!cancelled) toast.error("Failed to load users.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [page, pageSize, roleFilter, debouncedQuery]);

  async function handleRoleChange(id: string, role: string) {
    const ok = await confirm({
      title: `Change this user's role to ${role}?`,
      confirmLabel: "Change Role",
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/admin/users/${id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      toast.success("Role updated.");
      setUsers((prev) =>
        prev.map((u) => (u._id === id ? { ...u, role: role as User["role"] } : u)),
      );
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed to update role.");
    }
  }

  async function handleDelete(id: string) {
    const ok = await confirm({
      title: "Permanently delete this user?",
      description: "This cannot be undone.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/admin/users/${id}`, { method: "DELETE" });
      toast.success("User deleted.");
      setUsers((prev) => prev.filter((u) => u._id !== id));
      setTotal((t) => Math.max(0, t - 1));
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed to delete user.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-ink">Users</h1>
          <p className="mt-1 text-sm text-muted-ink">
            {total.toLocaleString()} {debouncedQuery || roleFilter ? "matching" : "total"} users
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink" />
          <Input
            placeholder="Search by name or email"
            value={query}
            className="pl-9"
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {["", "buyer", "organizer", "admin"].map((r) => (
          <button
            key={r}
            onClick={() => setRoleFilter(r)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-medium capitalize transition-colors",
              roleFilter === r
                ? "border-ink bg-ink text-paper"
                : "border-border-warm text-muted-ink hover:border-ink hover:text-ink",
            )}
          >
            {r || "All"}
          </button>
        ))}
      </div>

      {/* Table */}
      {loading && users.length === 0 ? (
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
                  User
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Role
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Joined
                </th>
                <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {!loading && users.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-sm text-muted-ink">
                    No users match your search.
                  </td>
                </tr>
              )}
              {users.map((user) => (
                <tr
                  key={user._id}
                  className="h-[52px] border-b border-[--hairline] last:border-0 hover:bg-navy-025"
                >
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{user.fullName}</p>
                    <p className="text-xs text-muted-ink">
                      {user.email}
                      {!user.isVerified && (
                        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                          Unverified
                        </span>
                      )}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={user.role} />
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-ink">
                    {new Date(user.createdAt).toLocaleDateString("en-NG", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {user.role !== "organizer" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleRoleChange(user._id, "organizer")}
                        >
                          Make Organizer
                        </Button>
                      )}
                      {user.role !== "admin" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleRoleChange(user._id, "admin")}
                        >
                          Make Admin
                        </Button>
                      )}
                      {user.role !== "buyer" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleRoleChange(user._id, "buyer")}
                        >
                          Make Buyer
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-ember/30 text-ember hover:bg-ember/5"
                        onClick={() => handleDelete(user._id)}
                      >
                        Delete
                      </Button>
                    </div>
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
      {ConfirmDialog}
    </div>
  );
}
