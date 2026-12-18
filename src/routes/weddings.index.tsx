import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Heart, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RequireAuth } from "@/components/RequireAuth";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import {
  createWeddingSite,
  deleteWeddingSite,
  fetchMyWeddingSites,
  fetchWeddingTemplates,
  weddingSiteUrl,
  type ApiWeddingSite,
  type WeddingTemplate,
} from "@/lib/weddingApi";

export const Route = createFileRoute("/weddings/")({
  head: () => ({ meta: [{ title: "Wedding Invitations · Safwah" }] }),
  component: () => (
    <RequireAuth>
      <WeddingSitesPage />
    </RequireAuth>
  ),
});

/** "Aisha & Yusuf", or something honest when the couple hasn't typed names yet. */
function coupleName(site: ApiWeddingSite): string {
  const a = String(site.draftContent.partner1 ?? "").trim();
  const b = String(site.draftContent.partner2 ?? "").trim();
  if (a && b) return `${a} & ${b}`;
  return a || b || "Untitled invitation";
}

function WeddingSitesPage() {
  const navigate = useNavigate();
  const [sites, setSites] = useState<ApiWeddingSite[] | null>(null);
  const [templates, setTemplates] = useState<WeddingTemplate[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [choosing, setChoosing] = useState(false);
  const [creating, setCreating] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const { confirm, ConfirmDialog } = useConfirmDialog();

  // The whole card is a link to the editor, so this has to stop the click
  // before the router sees it.
  async function handleDelete(e: MouseEvent, site: ApiWeddingSite) {
    e.preventDefault();
    e.stopPropagation();

    const live = site.status === "published";
    const ok = await confirm({
      title: `Delete ${coupleName(site)}?`,
      description: live
        ? "This invitation is live. Deleting it takes the page down and removes every RSVP and well-wish with it. This cannot be undone."
        : "This removes the invitation and everything saved in it. This cannot be undone.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;

    setDeleting(site._id);
    try {
      await deleteWeddingSite(site._id);
      setReload((n) => n + 1);
    } catch {
      setError("Couldn't delete that invitation");
    } finally {
      setDeleting(null);
    }
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    // One round trip, not two: every card shows its template's name.
    Promise.all([fetchMyWeddingSites(), fetchWeddingTemplates()])
      .then(([mine, lib]) => {
        if (cancelled) return;
        setSites(mine);
        setTemplates(lib.templates);
      })
      .catch(() => {
        if (cancelled) return;
        setError("Couldn't load your invitations");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const templateName = useMemo(() => {
    const byId = new Map(templates.map((t) => [t.id, t.name]));
    return (id: string) => byId.get(id) ?? id;
  }, [templates]);

  async function startSite(templateId: string) {
    setCreating(templateId);
    try {
      const site = await createWeddingSite(templateId);
      navigate({ to: "/weddings/$siteId", params: { siteId: site._id } });
    } catch {
      setCreating(null);
      setError("Couldn't start that invitation. Please try again.");
      setChoosing(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl overflow-x-hidden px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink sm:text-4xl">
            Wedding Invitations
          </h1>
          <p className="mt-1 text-sm text-muted-ink">
            Build a website for your day and share one link with everyone.
          </p>
        </div>
        {!loading && sites && sites.length > 0 && (
          <Button onClick={() => setChoosing(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            New invitation
          </Button>
        )}
      </header>

      {loading && (
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-border-warm bg-surface"
            />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-border-warm bg-surface p-8 text-center">
          <p className="font-display text-xl text-ink">{error}</p>
          <Button className="mt-4" onClick={() => setReload((r) => r + 1)}>
            Try Again
          </Button>
        </div>
      )}

      {!loading && !error && sites?.length === 0 && (
        <div className="flex flex-col items-center rounded-2xl border border-border-warm bg-surface p-12 text-center">
          <Heart className="h-12 w-12 text-muted-ink/50" strokeWidth={1.25} />
          <p className="mt-4 font-display text-2xl text-ink">No invitation yet</p>
          <p className="mt-1 max-w-sm text-sm text-muted-ink">
            Choose a design, fill in your details, and share the link on WhatsApp.
          </p>
          <Button className="mt-6" onClick={() => setChoosing(true)}>
            Start an invitation
          </Button>
        </div>
      )}

      {!loading && !error && sites && sites.length > 0 && (
        <div className="space-y-3">
          {sites.map((site) => (
            <Link
              key={site._id}
              to="/weddings/$siteId"
              params={{ siteId: site._id }}
              className="block rounded-2xl border border-border-warm bg-surface p-5 transition-colors hover:bg-ink/5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl text-ink">{coupleName(site)}</h2>
                  <p className="mt-0.5 text-xs text-muted-ink">
                    {templateName(site.templateId)} · edited{" "}
                    {new Date(site.updatedAt).toLocaleDateString("en-NG", {
                      day: "numeric",
                      month: "short",
                    })}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <span
                    className={
                      "rounded-full px-3 py-1 text-xs font-medium " +
                      (site.status === "published"
                        ? "bg-ink text-paper"
                        : "border border-border-warm text-muted-ink")
                    }
                  >
                    {site.status === "published" ? "Live" : "Draft"}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => handleDelete(e, site)}
                    disabled={deleting === site._id}
                    aria-label={`Delete ${coupleName(site)}`}
                    className="rounded-full p-2 text-muted-ink transition-colors hover:bg-ember/10 hover:text-ember disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {site.slug && (
                <p className="mt-3 truncate text-sm text-muted-ink">{weddingSiteUrl(site.slug)}</p>
              )}
            </Link>
          ))}
        </div>
      )}

      {ConfirmDialog}

      <Dialog
        open={choosing}
        onOpenChange={(open) => {
          // Don't let a stray Escape or backdrop click abandon a site that
          // is already being created on the server.
          if (!creating) setChoosing(open);
        }}
      >
        <DialogContent className="max-h-[80vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl text-ink">Choose a design</DialogTitle>
            <DialogDescription>
              You can change this later without losing what you've written.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            {templates.map((t) => (
              <button
                key={t.id}
                type="button"
                disabled={creating !== null}
                onClick={() => startSite(t.id)}
                className="overflow-hidden rounded-xl border border-border-warm text-left transition-colors hover:bg-ink/5 disabled:opacity-50"
              >
                <img
                  src={t.thumbnail}
                  alt=""
                  className="aspect-[3/4] w-full bg-muted object-cover"
                />
                <div className="p-3">
                  <p className="font-display text-base text-ink">{t.name}</p>
                  <p className="mt-0.5 text-xs text-muted-ink">
                    {creating === t.id ? "Starting…" : t.description}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
