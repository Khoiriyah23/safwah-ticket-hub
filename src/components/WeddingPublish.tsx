import { useEffect, useRef, useState } from "react";
import { Check, Copy, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  checkWeddingSlug,
  publishWeddingSite,
  setWeddingSlug,
  suggestWeddingSlugs,
  unpublishWeddingSite,
  weddingSiteUrl,
  type ApiWeddingSite,
  type SlugVerdict,
} from "@/lib/weddingApi";

type PublishError = { message?: string; missing?: string[] };

export function WeddingPublish({
  open,
  onOpenChange,
  site,
  onUpdated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  site: ApiWeddingSite;
  onUpdated: (site: ApiWeddingSite) => void;
}) {
  const [slug, setSlug] = useState(site.slug ?? "");
  const [verdict, setVerdict] = useState<SlugVerdict | null>(null);
  const [checking, setChecking] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);

  const checkSeq = useRef(0);
  const { confirm, ConfirmDialog } = useConfirmDialog();

  // Offer links built from their names, but only to a couple who has none.
  useEffect(() => {
    if (!open || site.slug) return;
    suggestWeddingSlugs(site._id)
      .then(setSuggestions)
      .catch(() => setSuggestions([]));
  }, [open, site._id, site.slug]);

  // Live availability while they type.
  useEffect(() => {
    const trimmed = slug.trim();
    if (!open || !trimmed || trimmed === site.slug) {
      setVerdict(null);
      return;
    }
    const timer = setTimeout(() => {
      const seq = ++checkSeq.current;
      setChecking(true);
      checkWeddingSlug(trimmed, site._id)
        .then((v) => {
          if (seq === checkSeq.current) setVerdict(v);
        })
        .catch(() => {
          if (seq === checkSeq.current) setVerdict(null);
        })
        .finally(() => {
          if (seq === checkSeq.current) setChecking(false);
        });
    }, 400);
    return () => clearTimeout(timer);
  }, [slug, open, site._id, site.slug]);

  async function saveLink() {
    setSaving(true);
    try {
      const res = await setWeddingSlug(site._id, slug.trim());
      onUpdated(res.site);
      toast.success(
        res.previousSlug ? "Link changed. The old one still reaches your page." : "Link saved",
      );
    } catch (e) {
      toast.error((e as PublishError).message ?? "That link could not be saved");
    } finally {
      setSaving(false);
    }
  }

  async function publish() {
    setPublishing(true);
    setMissing([]);
    try {
      const res = await publishWeddingSite(site._id);
      onUpdated(res.site);
      toast.success("Your invitation is live");
    } catch (e) {
      const err = e as PublishError;
      setMissing(err.missing ?? []);
      if (!err.missing?.length) {
        toast.error(err.message ?? "Could not publish");
      }
    } finally {
      setPublishing(false);
    }
  }

  async function unpublish() {
    // One click should not take down a page three hundred guests already
    // have in their WhatsApp.
    const sure = await confirm({
      title: "Take your invitation offline?",
      description:
        "Anyone opening your link will be told there is no site there. Nothing you have written is lost, and publishing again brings it straight back.",
      confirmLabel: "Take offline",
      cancelLabel: "Keep it live",
      destructive: true,
    });
    if (!sure) return;

    setPublishing(true);
    try {
      onUpdated(await unpublishWeddingSite(site._id));
      toast.success("Taken offline. Nothing you wrote is lost.");
    } catch {
      toast.error("Could not take it offline");
    } finally {
      setPublishing(false);
    }
  }

  const live = site.status === "published";
  const url = site.slug ? weddingSiteUrl(site.slug) : "";
  const dirtySlug = slug.trim() !== (site.slug ?? "");
  const canSaveLink = dirtySlug && !!slug.trim() && verdict?.available !== false;

  return (
    <>
      {ConfirmDialog}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl text-ink">
              {live ? "Your invitation is live" : "Share your invitation"}
            </DialogTitle>
            <DialogDescription>
              {live
                ? "Anyone with this link can see it."
                : "Choose your link, then publish when you're ready."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="slug" className="text-sm font-medium text-ink">
                Your link
              </Label>
              <div className="flex items-center gap-1.5">
                <Input
                  id="slug"
                  value={slug}
                  placeholder="aisha-and-yusuf"
                  autoCapitalize="none"
                  spellCheck={false}
                  onChange={(e) => setSlug(e.target.value.toLowerCase())}
                  className="font-mono"
                />
                <span className="shrink-0 text-sm text-muted-ink">.safwahtickets.com</span>
              </div>

              {checking && (
                <p className="flex items-center gap-1.5 text-xs text-muted-ink">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Checking
                </p>
              )}

              {!checking && verdict?.available === true && (
                <p className="flex items-center gap-1.5 text-xs text-emerald-700">
                  <Check className="h-3 w-3" />
                  That one is free
                </p>
              )}

              {!checking && verdict?.available === false && (
                <div className="space-y-1.5">
                  <p className="text-xs text-destructive">{verdict.message}</p>
                  {!!verdict.suggestions?.length && (
                    <div className="flex flex-wrap gap-1.5">
                      {verdict.suggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSlug(s)}
                          className="rounded-full border border-border-warm px-3 py-1 font-mono text-xs text-charcoal hover:bg-ink/5"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {!site.slug && !slug && suggestions.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSlug(s)}
                      className="rounded-full border border-border-warm px-3 py-1 font-mono text-xs text-charcoal hover:bg-ink/5"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}

              {live && dirtySlug && (
                <p className="text-xs text-muted-ink">
                  Guests holding the old link will still reach your page — it redirects here.
                </p>
              )}

              {canSaveLink && (
                <Button size="sm" className="mt-1" disabled={saving} onClick={saveLink}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save link"}
                </Button>
              )}
            </div>

            {site.slug && (
              <div className="rounded-xl border border-border-warm bg-surface p-4">
                <p className="break-all font-mono text-sm text-ink">{url}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void navigator.clipboard
                        .writeText(url)
                        .then(() => toast.success("Link copied"))
                        .catch(() => toast.error("Couldn't copy"));
                    }}
                  >
                    <Copy className="mr-1.5 h-3.5 w-3.5" />
                    Copy
                  </Button>
                  {live && (
                    <Button size="sm" variant="outline" asChild>
                      <a href={url} target="_blank" rel="noreferrer">
                        <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                        Open
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            )}

            {missing.length > 0 && (
              <div className="rounded-xl border border-border-warm bg-surface p-4">
                <p className="text-sm font-medium text-ink">A few details are still needed</p>
                <ul className="mt-2 list-inside list-disc space-y-0.5 text-sm text-muted-ink">
                  {missing.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {!live ? (
                <Button disabled={!site.slug || publishing} onClick={publish}>
                  {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : "Publish"}
                </Button>
              ) : (
                <>
                  <Button disabled={publishing} onClick={publish}>
                    {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : "Republish"}
                  </Button>
                  <Button variant="outline" disabled={publishing} onClick={unpublish}>
                    Take offline
                  </Button>
                </>
              )}
            </div>

            {!site.slug && (
              <p className="text-xs text-muted-ink">Save your link before publishing.</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
