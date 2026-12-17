import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  apiFetch,
  type ApiEventApplication,
  type ApplicationQuestion,
  type OrganizerEventsResponse,
} from "@/lib/api";
import { toast } from "sonner";

export const Route = createFileRoute("/organizer/events/$id/applications")({
  head: () => ({ meta: [{ title: "Applications · Safwah" }] }),
  component: ApplicationsPage,
});

type FilterTab = "all" | "pending" | "approved" | "rejected";

function ApplicationsPage() {
  const { id } = Route.useParams();
  const [applications, setApplications] = useState<ApiEventApplication[] | null>(null);
  const [questions, setQuestions] = useState<ApplicationQuestion[]>([]);
  const [eventTitle, setEventTitle] = useState("Event");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [tab, setTab] = useState<FilterTab>("pending");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [resendId, setResendId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  function fetchApplications() {
    setLoading(true);
    setError(false);
    Promise.all([
      apiFetch<{
        success: boolean;
        applications: ApiEventApplication[];
        questions: ApplicationQuestion[];
      }>(`/api/organizers/events/${id}/applications`),
      apiFetch<OrganizerEventsResponse>("/api/organizers/events").catch(() => null),
    ])
      .then(([res, evs]) => {
        setApplications(res.applications);
        setQuestions(res.questions);
        const match = evs?.events?.find((e) => e._id === id);
        if (match) setEventTitle(match.title);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    fetchApplications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function review(applicationId: string, status: "approved" | "rejected") {
    setBusyId(applicationId);
    try {
      await apiFetch(`/api/organizers/events/${id}/applications/${applicationId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setApplications((prev) =>
        prev ? prev.map((a) => (a._id === applicationId ? { ...a, status } : a)) : prev,
      );
      toast.success(status === "approved" ? "Applicant approved" : "Applicant rejected");
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Something went wrong.");
    } finally {
      setBusyId(null);
    }
  }

  async function exportApproved() {
    setExporting(true);
    try {
      const token = window.localStorage.getItem("safwah_token");
      const res = await fetch(
        `${import.meta.env.VITE_API_BASE}/api/organizers/events/${id}/applications/export`,
        { headers: token ? { Authorization: `Bearer ${token}` } : {} },
      );
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${eventTitle.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-applicants.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Couldn't export applications.");
    } finally {
      setExporting(false);
    }
  }

  async function resendNotification(applicationId: string) {
    setResendId(applicationId);
    try {
      await apiFetch(
        `/api/organizers/events/${id}/applications/${applicationId}/resend-notification`,
        {
          method: "POST",
        },
      );
      toast.success("Notification resent");
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Couldn't resend notification.");
    } finally {
      setResendId(null);
    }
  }

  const filtered = (applications ?? []).filter((a) => tab === "all" || a.status === tab);
  const counts = {
    all: applications?.length ?? 0,
    pending: applications?.filter((a) => a.status === "pending").length ?? 0,
    approved: applications?.filter((a) => a.status === "approved").length ?? 0,
    rejected: applications?.filter((a) => a.status === "rejected").length ?? 0,
  };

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
        <h1 className="font-display text-3xl text-ink sm:text-4xl">{eventTitle}</h1>
        <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted-ink">
          {counts.all} {counts.all === 1 ? "application" : "applications"}
        </p>
      </div>

      <Button
        variant="outline"
        size="sm"
        className="w-fit gap-2"
        disabled={exporting || counts.all === 0}
        onClick={exportApproved}
      >
        {exporting && <Loader2 className="h-4 w-4 animate-spin" />}
        Download CSV (All · {counts.all})
      </Button>

      <div className="flex flex-wrap gap-2">
        {(["pending", "approved", "rejected", "all"] as FilterTab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium capitalize transition-colors",
              tab === t
                ? "border-ink bg-ink text-paper"
                : "border-border-warm text-ink hover:border-ink",
            )}
          >
            {t} ({counts[t]})
          </button>
        ))}
      </div>

      {loading && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          Loading applications…
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          Couldn't load applications.
        </div>
      )}

      {!loading && !error && (
        <div className="flex flex-col gap-3">
          {filtered.map((app) => (
            <div key={app._id} className="rounded-2xl border border-border-warm bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-ink">{app.applicant?.fullName ?? "—"}</p>
                  <p className="text-sm text-muted-ink">{app.applicant?.email ?? ""}</p>
                </div>
                <StatusBadge status={app.status} />
              </div>

              {questions.length > 0 && (
                <div className="mt-4 flex flex-col gap-2 border-t border-border-warm pt-4">
                  {questions.map((q) => {
                    const answer = app.answers.find((a) => a.questionId === q.id)?.value;
                    return (
                      <div key={q.id} className="text-sm">
                        <p className="font-medium text-ink">{q.label}</p>
                        <p className="text-muted-ink">{answer || "—"}</p>
                      </div>
                    );
                  })}
                </div>
              )}

              {app.status === "pending" && (
                <div className="mt-4 flex gap-2 border-t border-border-warm pt-4">
                  <Button
                    size="sm"
                    variant="sage"
                    disabled={busyId === app._id}
                    onClick={() => review(app._id, "approved")}
                    className="gap-2"
                  >
                    {busyId === app._id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === app._id}
                    onClick={() => review(app._id, "rejected")}
                    className="gap-2"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject
                  </Button>
                </div>
              )}
              {app.status !== "pending" && (
                <div className="mt-4 border-t border-border-warm pt-4">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={resendId === app._id}
                    onClick={() => resendNotification(app._id)}
                    className="gap-2"
                  >
                    {resendId === app._id && <Loader2 className="h-4 w-4 animate-spin" />}
                    Resend Notification Email
                  </Button>
                </div>
              )}
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
              No {tab !== "all" ? tab : ""} applications.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: "pending" | "approved" | "rejected" }) {
  const styles =
    status === "approved"
      ? "bg-sage/15 text-sage"
      : status === "rejected"
        ? "bg-ember/15 text-ember"
        : "bg-muted text-muted-ink";
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider",
        styles,
      )}
    >
      {status}
    </span>
  );
}
