import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Trash2, Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";

export const Route = createFileRoute("/organizer/events/$id/scanners")({
  head: () => ({ meta: [{ title: "Manage Scanners · Safwah" }] }),
  component: ScannersPage,
});

type Scanner = {
  _id: string;
  user: { fullName: string; email: string };
  createdAt: string;
};

function ScannersPage() {
  const { id } = Route.useParams();
  const [scanners, setScanners] = useState<Scanner[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [inviting, setInviting] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  useEffect(() => {
    loadScanners();
  }, [id]);

  function loadScanners() {
    setLoading(true);
    apiFetch<{ scanners: Scanner[] }>(`/api/organizers/events/${id}/scanners`)
      .then((d) => setScanners(d.scanners ?? []))
      .catch(() => setScanners([]))
      .finally(() => setLoading(false));
  }

  async function handleInvite() {
    if (!email.trim()) {
      toast.error("Please enter an email address.");
      return;
    }
    setInviting(true);
    try {
      await apiFetch(`/api/organizers/events/${id}/scanners`, {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          fullName: fullName.trim() || undefined,
        }),
      });
      toast.success("Scanner access granted.");
      setEmail("");
      setFullName("");
      loadScanners();
    } catch (err) {
      toast.error(
        (err as { message?: string })?.message ?? "Could not add scanner."
      );
    } finally {
      setInviting(false);
    }
  }

  async function handleRevoke(scannerId: string) {
    setRevokingId(scannerId);
    try {
      await apiFetch(`/api/organizers/events/${id}/scanners/${scannerId}`, {
        method: "DELETE",
      });
      setScanners((prev) => prev?.filter((s) => s._id !== scannerId) ?? null);
      toast.success("Scanner access revoked.");
    } catch (err) {
      toast.error(
        (err as { message?: string })?.message ?? "Could not revoke access."
      );
    } finally {
      setRevokingId(null);
    }
  }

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

      <div>
        <h1 className="font-display text-3xl text-ink sm:text-4xl">
          Manage Scanners
        </h1>
        <p className="mt-2 text-sm text-muted-ink">
          Authorize up to 10 people to scan and check in tickets at the door
          for this event.
        </p>
      </div>

      <div className="rounded-2xl border border-border-warm bg-surface p-5">
        <p className="mb-3 text-sm font-medium text-ink">Add a scanner</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Label>Email</Label>
            <Input
              className="mt-1"
              type="email"
              placeholder="scanner@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="flex-1">
            <Label>
              Full Name{" "}
              <span className="text-muted-ink">
                (only needed if they don't have a Safwah account yet)
              </span>
            </Label>
            <Input
              className="mt-1"
              placeholder="Full name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
          <Button onClick={handleInvite} disabled={inviting} className="gap-2 shrink-0">
            {inviting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            Add Scanner
          </Button>
        </div>
      </div>

      {loading && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          Loading scanners…
        </div>
      )}

      {!loading && scanners && scanners.length === 0 && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          No scanners added yet.
        </div>
      )}

      {!loading && scanners && scanners.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-border-warm bg-surface">
          {scanners.map((s, i) => (
            <div
              key={s._id}
              className={`flex items-center justify-between px-5 py-4 ${
                i !== scanners.length - 1 ? "border-b border-border-warm" : ""
              }`}
            >
              <div>
                <p className="font-medium text-ink">{s.user.fullName}</p>
                <p className="text-xs text-muted-ink">{s.user.email}</p>
              </div>
              <button
                onClick={() => handleRevoke(s._id)}
                disabled={revokingId === s._id}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-ember hover:bg-ember/10 disabled:opacity-50"
              >
                {revokingId === s._id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                Revoke
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}