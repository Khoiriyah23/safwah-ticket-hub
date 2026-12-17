import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Search, Download } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  apiFetch,
  type Attendee,
  type AttendeesResponse,
  type OrganizerEventsResponse,
} from "@/lib/api";
import { cn } from "@/lib/utils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export const Route = createFileRoute("/organizer/events/$id/attendees")({
  head: () => ({ meta: [{ title: "Attendees · Safwah" }] }),
  component: AttendeesPage,
});

function initialsOf(name?: string) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase() || "?";
}

function formatShortDate(iso?: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d
    .toLocaleDateString("en-US", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    .toUpperCase();
}

const hasDetails = (a: Attendee): boolean => (a.checkoutAnswers?.length ?? 0) > 0;
const detailsOf = (a: Attendee, sep: string): string =>
  (a.checkoutAnswers ?? []).map((q) => `${q.label}: ${q.value}`).join(sep);

function AttendeesPage() {
  const { id } = Route.useParams();
  const [attendees, setAttendees] = useState<Attendee[] | null>(null);
  const [total, setTotal] = useState(0);
  const [eventTitle, setEventTitle] = useState<string>("Event");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);

    const fetchAllAttendees = async (): Promise<AttendeesResponse> => {
      const first = await apiFetch<AttendeesResponse>(
        `/api/organizers/events/${id}/attendees?limit=100&page=1`,
      );
      const totalPages = first.totalPages ?? 1;
      let all = first.attendees ?? [];
      for (let page = 2; page <= totalPages; page++) {
        const next = await apiFetch<AttendeesResponse>(
          `/api/organizers/events/${id}/attendees?limit=100&page=${page}`,
        );
        all = all.concat(next.attendees ?? []);
      }
      return { ...first, attendees: all };
    };
    Promise.all([
      fetchAllAttendees(),
      apiFetch<OrganizerEventsResponse>("/api/organizers/events").catch(() => null),
    ])
      .then(([att, evs]) => {
        if (cancelled) return;
        setAttendees(att.attendees || []);
        setTotal(att.total ?? att.count ?? att.attendees?.length ?? 0);
        const match = evs?.events?.find((e) => e._id === id);
        if (match) setEventTitle(match.title);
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

  const filtered = useMemo(() => {
    if (!attendees) return [];
    const q = query.trim().toLowerCase();
    if (!q) return attendees;
    return attendees.filter((a) => {
      const name = a.buyerSnapshot?.fullName?.toLowerCase() ?? "";
      const email = a.buyerSnapshot?.email?.toLowerCase() ?? "";
      return name.includes(q) || email.includes(q);
    });
  }, [attendees, query]);

  function downloadAttendeePdf() {
    if (!attendees || attendees.length === 0) return;

    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text(eventTitle, 14, 18);
    doc.setFontSize(10);
    doc.setTextColor(120);
    doc.text(`Attendee list — ${total} total`, 14, 25);

    // Group by tier name, then sort each group alphabetically by full name
    const byTier = new Map<string, Attendee[]>();
    for (const a of attendees) {
      const tier = a.tierSnapshot?.name ?? "Unknown";
      if (!byTier.has(tier)) byTier.set(tier, []);
      byTier.get(tier)!.push(a);
    }
    for (const list of byTier.values()) {
      list.sort((a, b) =>
        (a.buyerSnapshot?.fullName ?? "").localeCompare(b.buyerSnapshot?.fullName ?? ""),
      );
    }

    let cursorY = 32;
    for (const [tierName, list] of Array.from(byTier.entries()).sort((a, b) =>
      a[0].localeCompare(b[0]),
    )) {
      doc.setFontSize(12);
      doc.setTextColor(0);
      doc.text(`${tierName} (${list.length})`, 14, cursorY);

      autoTable(doc, {
        startY: cursorY + 4,
        head: [
          [
            "#",
            "Name",
            "Email",
            "Ticket Code",
            "Checked In",
            ...(list.some(hasDetails) ? ["Details"] : []),
          ],
        ],
        body: list.map((a, i) => [
          String(i + 1),
          a.buyerSnapshot?.fullName ?? "—",
          a.buyerSnapshot?.email ?? "—",
          a.ticketCode,
          a.isCheckedIn ? "Yes" : "No",
          ...(list.some(hasDetails) ? [detailsOf(a, "; ")] : []),
        ]),
        styles: { fontSize: 9 },
        headStyles: { fillColor: [30, 30, 30] },
        margin: { left: 14, right: 14 },
      });

      // jspdf-autotable attaches this to the jsPDF instance at runtime but
      // does not extend the published types, so it has to be declared here.
      cursorY = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;
    }

    doc.save(`${eventTitle.replace(/[^a-z0-9]+/gi, "-")}-attendees.pdf`);
  }
  function downloadAttendeeCsv() {
    if (!attendees || attendees.length === 0) return;
    // Buyers type their own answers, so neutralise spreadsheet formulas (=, +, -, @).
    const escapeCsv = (value: string) => {
      // Matric and phone numbers must stay text: Excel would show 2.3E+08 or drop leading zeros.
      if (/^\d+$/.test(value) && (value.length >= 8 || value.startsWith("0"))) {
        return `"=""${value}"""`;
      }
      const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const questions = new Map<string, string>();
    for (const a of attendees) {
      for (const q of a.checkoutAnswers ?? []) {
        if (!questions.has(q.questionId)) questions.set(q.questionId, q.label);
      }
    }
    const header = [
      "Name",
      "Email",
      "Tier",
      "Ticket Code",
      "Checked In",
      ...Array.from(questions.values()),
    ];
    const rows = attendees.map((a) => [
      a.buyerSnapshot?.fullName ?? "",
      a.buyerSnapshot?.email ?? "",
      a.tierSnapshot?.name ?? "",
      a.ticketCode ?? "",
      a.isCheckedIn ? "Yes" : "No",
      ...Array.from(questions.keys()).map(
        (id) => a.checkoutAnswers?.find((q) => q.questionId === id)?.value ?? "",
      ),
    ]);
    const csv = [header, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\r\n");
    // Prepend a UTF-8 BOM so Excel renders special characters correctly
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${eventTitle.replace(/[^a-z0-9]+/gi, "-")}-attendees.csv`;
    link.click();
    URL.revokeObjectURL(url);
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

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-display text-3xl text-ink sm:text-4xl">{eventTitle}</h1>
          <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted-ink">
            {total} {total === 1 ? "attendee" : "attendees"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={downloadAttendeePdf}
            disabled={!attendees || attendees.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-border-warm px-4 py-2 text-sm font-medium text-ink hover:bg-surface disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Download PDF
          </button>
          <button
            type="button"
            onClick={downloadAttendeeCsv}
            disabled={!attendees || attendees.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-border-warm px-4 py-2 text-sm font-medium text-ink hover:bg-surface disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Download CSV
          </button>
          <Link
            to="/organizer/events/$id/scanners"
            params={{ id }}
            className="inline-flex items-center gap-2 rounded-xl border border-border-warm px-4 py-2 text-sm font-medium text-ink hover:bg-surface"
          >
            Manage Scanners
          </Link>
          <Link
            to="/organizer/scan/$eventId"
            params={{ eventId: id }}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-purple px-4 py-2 text-sm font-medium text-white hover:bg-brand-purple/90"
          >
            Scan Tickets
          </Link>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink" />
        <Input
          placeholder="Search by name or email"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {loading && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          Loading attendees…
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          Couldn't load attendees.
        </div>
      )}

      {!loading && !error && attendees && (
        <>
          <p className="text-xs text-muted-ink">
            Showing {filtered.length} of {total}
          </p>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-border-warm bg-surface md:block">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">
                <tr className="border-b border-border-warm">
                  <th className="px-5 py-3 font-normal">Attendee</th>
                  <th className="px-5 py-3 font-normal">Tier</th>
                  <th className="px-5 py-3 font-normal">Ticket Code</th>
                  <th className="px-5 py-3 font-normal">Purchase Date</th>
                  <th className="px-5 py-3 font-normal">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => (
                  <tr key={a._id} className="border-b border-border-warm last:border-b-0">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-ink text-paper text-xs font-semibold">
                          {initialsOf(a.buyerSnapshot?.fullName)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink">
                            {a.buyerSnapshot?.fullName ?? "—"}
                          </p>
                          <p className="truncate text-xs text-muted-ink">
                            {a.buyerSnapshot?.email ?? ""}
                          </p>
                          {hasDetails(a) && (
                            <p className="mt-0.5 break-words text-xs text-ink/70">
                              {detailsOf(a, " · ")}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="inline-block rounded-full bg-ink px-2.5 py-0.5 text-[10px] font-medium text-paper">
                        {a.tierSnapshot?.name}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-muted-ink">
                      {a.ticketCode.slice(0, 8)}…
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-muted-ink">
                      {formatShortDate(a.createdAt)}
                    </td>
                    <td className="px-5 py-4">
                      <StatusPill checkedIn={!!a.isCheckedIn} />
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-sm text-muted-ink">
                      No attendees match your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="flex flex-col gap-3 md:hidden">
            {filtered.map((a) => (
              <div key={a._id} className="rounded-2xl border border-border-warm bg-surface p-4">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-ink text-paper text-xs font-semibold">
                    {initialsOf(a.buyerSnapshot?.fullName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-ink">
                      {a.buyerSnapshot?.fullName ?? "—"}
                    </p>
                    <p className="truncate text-xs text-muted-ink">
                      {a.buyerSnapshot?.email ?? ""}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="inline-block rounded-full bg-ink px-2.5 py-0.5 text-[10px] font-medium text-paper">
                    {a.tierSnapshot?.name}
                  </span>
                  <StatusPill checkedIn={!!a.isCheckedIn} />
                </div>
                <p className="mt-2 font-mono text-[10px] text-muted-ink">
                  {a.ticketCode.slice(0, 8)}… · {formatShortDate(a.createdAt)}
                </p>
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="rounded-2xl border border-border-warm bg-surface p-6 text-center text-sm text-muted-ink">
                No attendees match your search.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function StatusPill({ checkedIn }: { checkedIn: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium",
        checkedIn ? "text-sage" : "text-muted-ink",
      )}
    >
      {checkedIn ? (
        "Checked In ✓"
      ) : (
        <>
          <span className="h-1.5 w-1.5 rounded-full bg-muted-ink/50" />
          Active
        </>
      )}
    </span>
  );
}
