import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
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
  const [roleFilter, setRoleFilter] = useState("");
  const [total, setTotal] = useState(0);

  useEffect(() => {
    fetchUsers();
  }, [roleFilter]);

  async function fetchUsers(search = "") {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (roleFilter) params.set("role", roleFilter);
      if (search) params.set("search", search);
      const res = await apiFetch<{ users: User[]; total: number }>(
        `/api/admin/users?${params.toString()}`
      );
      setUsers(res.users);
      setTotal(res.total);
    } catch {
      toast.error("Failed to load users.");
    } finally {
      setLoading(false);
    }
  }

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
        prev.map((u) => (u._id === id ? { ...u, role: role as User["role"] } : u))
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
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed to delete user.");
    }
  }

  const roleBadge = (role: string) => {
    const map: Record<string, string> = {
      admin: "bg-ember/10 text-ember",
      organizer: "bg-sage/10 text-sage",
      buyer: "bg-ink/10 text-ink",
    };
    return map[role] ?? "bg-ink/10 text-ink";
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-ink">Users</h1>
          <p className="mt-1 text-sm text-muted-ink">{total} total users</p>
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
            onKeyDown={(e) => e.key === "Enter" && fetchUsers(query)}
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
                : "border-border-warm text-muted-ink hover:border-ink hover:text-ink"
            )}
          >
            {r || "All"}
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
                <th className="px-4 py-3 font-medium text-muted-ink">User</th>
                <th className="px-4 py-3 font-medium text-muted-ink">Role</th>
                <th className="px-4 py-3 font-medium text-muted-ink">Joined</th>
                <th className="px-4 py-3 font-medium text-muted-ink">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user._id} className="border-b border-border-warm last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{user.fullName}</p>
                    <p className="text-xs text-muted-ink">{user.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium capitalize", roleBadge(user.role))}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-ink">
                    {new Date(user.createdAt).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {user.role !== "organizer" && (
                        <Button size="sm" variant="outline" onClick={() => handleRoleChange(user._id, "organizer")}>
                          Make Organizer
                        </Button>
                      )}
                      {user.role !== "admin" && (
                        <Button size="sm" variant="outline" onClick={() => handleRoleChange(user._id, "admin")}>
                          Make Admin
                        </Button>
                      )}
                      {user.role !== "buyer" && (
                        <Button size="sm" variant="outline" onClick={() => handleRoleChange(user._id, "buyer")}>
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
      {ConfirmDialog}
    </div>
  );
}