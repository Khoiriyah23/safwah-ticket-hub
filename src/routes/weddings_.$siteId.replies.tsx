import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Download, Loader2, Mail, Phone, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RequireAuth } from "@/components/RequireAuth";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import {
  deleteWeddingRsvp,
  deleteWeddingWish,
  downloadWeddingRsvps,
  fetchWeddingRsvps,
  fetchWeddingSite,
  fetchWeddingWishes,
  moderateWeddingWish,
  type ApiWeddingRsvp,
  type ApiWeddingSite,
  type ApiWeddingWish,
  type RsvpTotals,
  type WishStatus,
} from "@/lib/weddingApi";

export const Route = createFileRoute("/weddings_/$siteId/replies")({
  head: () => ({ meta: [{ title: "Replies · Safwah" }] }),
  component: () => (
    <RequireAuth>
      <WeddingRepliesPage />
    </RequireAuth>
  ),
});

function coupleName(site: ApiWeddingSite | null): string {
  if (!site) return "Your invitation";
  const a = String(site.draftContent.partner1 ?? "").trim();
  const b = String(site.draftContent.partner2 ?? "").trim();
  if (a && b) return `${a} & ${b}`;
  return a || b || "Your invitation";
}

const when = (iso: string): string =>
  new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short" });

/** Yes, maybe and no each get their own colour, because that is the whole question. */
const ATTENDING: Record<ApiWeddingRsvp["attending"], { label: string; className: string }> = {
  yes: { label: "Coming", className: "bg-sage/15 text-sage border-sage/30" },
  maybe: { label: "Maybe", className: "bg-ink/5 text-muted-ink border-border-warm" },
  no: { label: "Can't come", className: "bg-ember/10 text-ember border-ember/25" },
};

function WeddingRepliesPage() {
  const { siteId } = Route.useParams();
  const { confirm, ConfirmDialog } = useConfirmDialog();

  const [site, setSite] = useState<ApiWeddingSite | null>(null);
  const [rsvps, setRsvps] = useState<ApiWeddingRsvp[] | null>(null);
  const [totals, setTotals] = useState<RsvpTotals | null>(null);
  const [wishes, setWishes] = useState<ApiWeddingWish[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [busyWish, setBusyWish] = useState<string | null>(null);
  const [busyRsvp, setBusyRsvp] = useState<string | null>(null);

  async function removeRsvp(r: ApiWeddingRsvp) {
    const ok = await confirm({
      title: `Remove ${r.guestName}'s reply?`,
      description:
        r.guests > 1
          ? `This takes ${r.guests} people off your headcount. It cannot be undone.`
          : "This takes them off your headcount. It cannot be undone.",
      confirmLabel: "Remove",
      destructive: true,
    });
    if (!ok) return;

    setBusyRsvp(r._id);
    try {
      await deleteWeddingRsvp(siteId, r._id);
      // Reloaded rather than filtered locally: the totals are worked out on
      // the server, and a headcount that disagrees with the list is worse
      // than a moment's wait.
      await load();
    } catch {
      setError("Couldn't remove that reply");
    } finally {
      setBusyRsvp(null);
    }
  }
  const [tab, setTab] = useState<"rsvps" | "wishes">("rsvps");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Wishes are allowed to fail on their own: a couple who switched the
      // wall off should still see who is coming.
      const [siteRes, rsvpRes, wishRes] = await Promise.all([
        fetchWeddingSite(siteId),
        fetchWeddingRsvps(siteId),
        fetchWeddingWishes(siteId).catch(() => [] as ApiWeddingWish[]),
      ]);
      setSite(siteRes);
      setRsvps(rsvpRes.rsvps);
      setTotals(rsvpRes.totals);
      setWishes(wishRes);
      setError(null);
    } catch {
      setError("Couldn't load your replies");
    } finally {
      setLoading(false);
    }
  }, [siteId]);

  useEffect(() => {
    void load();
  }, [load]);

  const pendingWishes = useMemo(
    () => (wishes ?? []).filter((w) => w.status === "pending").length,
    [wishes],
  );

  async function onDownload() {
    setDownloading(true);
    try {
      await downloadWeddingRsvps(siteId);
    } catch {
      setError("Couldn't download the list");
    } finally {
      setDownloading(false);
    }
  }

  async function setWishStatus(wish: ApiWeddingWish, status: WishStatus) {
    setBusyWish(wish._id);
    try {
      const updated = await moderateWeddingWish(siteId, wish._id, status);
      setWishes((prev) => (prev ?? []).map((w) => (w._id === wish._id ? updated : w)));
    } catch {
      setError("Couldn't update that wish");
    } finally {
      setBusyWish(null);
    }
  }

  async function removeWish(wish: ApiWeddingWish) {
    const ok = await confirm({
      title: `Delete ${wish.displayName}'s wish?`,
      description: "This removes it permanently. Hiding it keeps it for you but takes it off your page.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;

    setBusyWish(wish._id);
    try {
      await deleteWeddingWish(siteId, wish._id);
      setWishes((prev) => (prev ?? []).filter((w) => w._id !== wish._id));
    } catch {
      setError("Couldn't delete that wish");
    } finally {
      setBusyWish(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-10">
      {ConfirmDialog}

      <Link
        to="/weddings/$siteId"
        params={{ siteId }}
        className="inline-flex items-center gap-1.5 text-sm text-muted-ink hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to your invitation
      </Link>

      <header className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-ink sm:text-4xl">Replies</h1>
          <p className="mt-1 text-sm text-muted-ink">{coupleName(site)}</p>
        </div>
        {rsvps && rsvps.length > 0 && (
          <Button variant="outline" size="sm" onClick={onDownload} disabled={downloading}>
            {downloading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Download className="mr-1.5 h-4 w-4" />
                Download list
              </>
            )}
          </Button>
        )}
      </header>

      {error && <p className="mt-4 text-sm text-ember">{error}</p>}

      {loading && (
        <div className="mt-10 flex justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-ink" />
        </div>
      )}

      {!loading && totals && (
        <>
          {/* The headcount, not the number of replies. Someone who replies for
              five is five people to feed, and that is the number a caterer asks
              for. */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Coming" value={totals.yes} accent />
            <Stat label="Maybe" value={totals.maybe} />
            <Stat label="Can't come" value={totals.no} />
            <Stat label="Guests expected" value={totals.headcount} accent />
          </div>

          <div className="mt-8 flex gap-2">
            <Tab active={tab === "rsvps"} onClick={() => setTab("rsvps")}>
              Who's coming{rsvps?.length ? ` (${rsvps.length})` : ""}
            </Tab>
            <Tab active={tab === "wishes"} onClick={() => setTab("wishes")}>
              Wishes{pendingWishes ? ` (${pendingWishes} new)` : ""}
            </Tab>
          </div>
        </>
      )}

      {!loading && tab === "rsvps" && (
        <div className="mt-5 space-y-3">
          {rsvps && rsvps.length === 0 && (
            <Empty
              title="No replies yet"
              body="Once you share your link, everyone who responds appears here."
            />
          )}
          {(rsvps ?? []).map((r) => {
            const badge = ATTENDING[r.attending];
            return (
              <div key={r._id} className="rounded-2xl border border-border-warm bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-ink">{r.guestName}</p>
                    <p className="mt-0.5 text-xs text-muted-ink">
                      {r.guests > 1 ? `${r.guests} people · ` : ""}
                      {when(r.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className={`rounded-full border px-3 py-1 text-xs font-medium ${badge.className}`}>
                      {badge.label}
                    </span>
                    <button
                      type="button"
                      disabled={busyRsvp === r._id}
                      onClick={() => removeRsvp(r)}
                      aria-label={`Remove ${r.guestName}'s reply`}
                      className="rounded-full p-2 text-muted-ink transition-colors hover:bg-ember/10 hover:text-ember disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {(r.phone || r.email) && (
                  <div className="mt-3 flex flex-wrap gap-4 text-sm">
                    {r.phone && (
                      <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1.5 text-muted-ink hover:text-ink">
                        <Phone className="h-3.5 w-3.5" />
                        {r.phone}
                      </a>
                    )}
                    {r.email && (
                      <a href={`mailto:${r.email}`} className="inline-flex items-center gap-1.5 text-muted-ink hover:text-ink">
                        <Mail className="h-3.5 w-3.5" />
                        {r.email}
                      </a>
                    )}
                  </div>
                )}

                {r.message && (
                  <p className="mt-3 border-l-2 border-border-warm pl-3 text-sm text-charcoal">
                    {r.message}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!loading && tab === "wishes" && (
        <div className="mt-5 space-y-3">
          {wishes && wishes.length === 0 && (
            <Empty
              title="No wishes yet"
              body="Guests can leave a few words on your page. New ones wait here for you to approve before anyone else sees them."
            />
          )}
          {(wishes ?? []).map((w) => (
            <div key={w._id} className="rounded-2xl border border-border-warm bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-ink">{w.displayName}</p>
                  <p className="mt-0.5 text-xs text-muted-ink">{when(w.createdAt)}</p>
                </div>
                <span className="rounded-full border border-border-warm px-3 py-1 text-xs capitalize text-muted-ink">
                  {w.status === "approved" ? "On your page" : w.status === "hidden" ? "Hidden" : "Waiting"}
                </span>
              </div>

              <p className="mt-3 text-sm text-charcoal">{w.message}</p>

              <div className="mt-4 flex flex-wrap gap-2">
                {w.status !== "approved" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyWish === w._id}
                    onClick={() => setWishStatus(w, "approved")}
                  >
                    Show on my page
                  </Button>
                )}
                {w.status !== "hidden" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyWish === w._id}
                    onClick={() => setWishStatus(w, "hidden")}
                  >
                    Hide
                  </Button>
                )}
                <button
                  type="button"
                  disabled={busyWish === w._id}
                  onClick={() => removeWish(w)}
                  aria-label={`Delete ${w.displayName}'s wish`}
                  className="ml-auto rounded-full p-2 text-muted-ink transition-colors hover:bg-ember/10 hover:text-ember disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className="rounded-2xl border border-border-warm bg-surface p-4">
      <p className={`font-display text-3xl ${accent ? "text-ink" : "text-muted-ink"}`}>{value}</p>
      <p className="mt-1 text-xs uppercase tracking-wider text-muted-ink">{label}</p>
    </div>
  );
}

function Tab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "rounded-full px-4 py-1.5 text-sm font-medium transition-colors " +
        (active ? "bg-ink text-paper" : "border border-border-warm text-charcoal hover:bg-ink/5")
      }
    >
      {children}
    </button>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border-warm p-8 text-center">
      <p className="font-medium text-ink">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-ink">{body}</p>
    </div>
  );
}
