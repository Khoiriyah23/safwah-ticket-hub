import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, Upload, Loader2 } from "lucide-react";
import { API_BASE, apiFetch, type OrganizerEventsResponse } from "@/lib/api";

export const Route = createFileRoute("/organizer/events/$id/bulk-tickets")({
  head: () => ({ meta: [{ title: "Bulk Tickets · Safwah" }] }),
  component: BulkTicketsPage,
});

type SkippedRow = { row: number; reason: string };

type Batch = {
  _id: string;
  status: "processing" | "completed" | "failed";
  totalRows: number;
  ticketsCreated: number;
  skippedRows: SkippedRow[];
  zipUrl: string | null;
  errorMessage: string | null;
  createdAt?: string;
};

function BulkTicketsPage() {
  const { id } = Route.useParams();
  const [eventTitle, setEventTitle] = useState("Event");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [batch, setBatch] = useState<Batch | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [history, setHistory] = useState<Batch[]>([]);

  async function loadHistory() {
    try {
      const res = await apiFetch<{ success: boolean; batches: Batch[] }>(
        `/api/organizers/events/${id}/bulk-tickets`,
      );
      const batches = res.batches ?? [];
      setHistory(batches);
      // Resume progress if a recent batch is still running (ignore stale
      // "processing" records older than 30 minutes — likely a dead job).
      const running = batches.find(
        (b) =>
          b.status === "processing" &&
          b.createdAt &&
          Date.now() - new Date(b.createdAt).getTime() < 30 * 60 * 1000,
      );
      if (running) {
        setBatch(running);
        pollBatch(running._id);
      }
    } catch {
      // history is a convenience — the page works without it
    }
  }

  useEffect(() => {
    apiFetch<OrganizerEventsResponse>("/api/organizers/events")
      .then((res) => {
        const match = res.events?.find((e) => e._id === id);
        if (match) setEventTitle(match.title);
      })
      .catch(() => {});
  }, [id]);

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  useEffect(() => {
    loadHistory();
  }, [id]);

  function pollBatch(batchId: string) {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const res = await apiFetch<{ success: boolean; batch: Batch }>(
          `/api/organizers/events/${id}/bulk-tickets/${batchId}`,
        );
        setBatch(res.batch);
        if (res.batch.status !== "processing" && pollRef.current) {
          clearInterval(pollRef.current);
          pollRef.current = null;
          loadHistory();
        }
      } catch {
        // transient network error — keep polling, next tick may succeed
      }
    }, 3000);
  }

  async function handleUpload() {
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    setBatch(null);
    try {
      const token =
        typeof window !== "undefined" ? window.localStorage.getItem("safwah_token") : null;
      const formData = new FormData();
      formData.append("csv", file);
      const res = await fetch(`${API_BASE}/api/organizers/events/${id}/bulk-tickets`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });
      const data = (await res.json()) as {
        success: boolean;
        message?: string;
        batchId?: string;
      };
      if (!res.ok || !data.batchId) {
        throw new Error(data.message ?? "Upload failed");
      }
      setBatch({
        _id: data.batchId,
        status: "processing",
        totalRows: 0,
        ticketsCreated: 0,
        skippedRows: [],
        zipUrl: null,
        errorMessage: null,
      });
      pollBatch(data.batchId);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      const e = err as { message?: string };
      setUploadError(e?.message ?? "Couldn't upload attendee list.");
    } finally {
      setUploading(false);
    }
  }

  // zipUrl is a public Cloudinary link — a plain <a href> handles the
  // download natively, no fetch/blob/auth-header needed (unlike apiDownload,
  // which is for endpoints that live behind our own API).
  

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
          Bulk ticket issuance
        </p>
      </div>

      <div className="rounded-2xl border border-border-warm bg-surface p-6">
        <p className="mb-4 text-sm text-muted-ink">
          Upload a CSV of attendees (Name, Email, Phone) to generate a QR-coded ticket
          for each person. You'll get a zip file with one QR image per attendee, plus a
          manifest — you send each ticket yourself by email or WhatsApp.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="text-sm text-ink file:mr-3 file:rounded-lg file:border file:border-border-warm file:bg-surface file:px-3 file:py-2 file:text-sm file:font-medium file:text-ink hover:file:bg-border-warm/30"
          />
          <button
            type="button"
            onClick={handleUpload}
            disabled={!file || uploading}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-purple px-4 py-2 text-sm font-medium text-white hover:bg-brand-purple/90 disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            {uploading ? "Uploading…" : "Upload & Generate"}
          </button>
        </div>
        {uploadError && <p className="mt-3 text-sm text-red-600">{uploadError}</p>}
      </div>

      {batch && (
        <div className="rounded-2xl border border-border-warm bg-surface p-6">
          {batch.status === "processing" && (
            <div className="flex items-center gap-2 text-sm text-muted-ink">
              <Loader2 className="h-4 w-4 animate-spin" />
              Processing your attendee list — this can take a few minutes for large
              lists…
            </div>
          )}

          {batch.status === "completed" && (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-ink">
                <span className="font-medium">{batch.ticketsCreated}</span> ticket
                {batch.ticketsCreated === 1 ? "" : "s"} created
                {batch.skippedRows.length > 0 && (
                  <>
                    {" · "}
                    <span className="text-muted-ink">
                      {batch.skippedRows.length} row
                      {batch.skippedRows.length === 1 ? "" : "s"} skipped
                    </span>
                  </>
                )}
              </p>

              <a
                href={batch.zipUrl ?? undefined}
                download
                className="inline-flex w-fit items-center gap-2 rounded-xl border border-border-warm px-4 py-2 text-sm font-medium text-ink hover:bg-surface"
              >
                <Download className="h-4 w-4" />
                Download Tickets (ZIP)
              </a>

              {batch.skippedRows.length > 0 && (
                <div className="mt-2">
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-muted-ink">
                    Skipped rows
                  </p>
                  <div className="flex flex-col gap-1">
                    {batch.skippedRows.map((r) => (
                      <p key={r.row} className="text-xs text-muted-ink">
                        Row {r.row}: {r.reason}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {batch.status === "failed" && (
            <p className="text-sm text-red-600">
              {batch.errorMessage ?? "Something went wrong processing this batch."}
            </p>
          )}
        </div>
      )}

      {history.filter((b) => b._id !== batch?._id).length > 0 && (
        <div className="rounded-2xl border border-border-warm bg-surface p-6">
          <p className="mb-3 font-mono text-[10px] uppercase tracking-widest text-muted-ink">
            Previous uploads
          </p>
          <div className="flex flex-col divide-y divide-border-warm">
            {history
              .filter((b) => b._id !== batch?._id)
              .map((b) => (
                <div
                  key={b._id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="text-sm text-ink">
                    <span className="font-medium">{b.ticketsCreated}</span> ticket
                    {b.ticketsCreated === 1 ? "" : "s"}
                    {b.skippedRows.length > 0 && (
                      <span className="text-muted-ink">
                        {" · "}
                        {b.skippedRows.length} skipped
                      </span>
                    )}
                    <p className="text-xs text-muted-ink">
                      {b.createdAt ? new Date(b.createdAt).toLocaleString() : ""} · {b.status}
                    </p>
                  </div>
                  {b.status === "completed" && b.zipUrl && (
                    <a
                      href={b.zipUrl}
                      download
                      className="inline-flex items-center gap-2 rounded-xl border border-border-warm px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download ZIP
                    </a>
                  )}
                  {b.status === "failed" && (
                    <p className="max-w-xs text-xs text-red-600">
                      {b.errorMessage ?? "Failed"}
                    </p>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
