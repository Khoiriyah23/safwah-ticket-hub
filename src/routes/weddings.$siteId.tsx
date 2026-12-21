import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertCircle, ArrowLeft, Check, ExternalLink, Inbox, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RequireAuth } from "@/components/RequireAuth";
import { WeddingForm } from "@/components/WeddingForm";
import { WeddingPublish } from "@/components/WeddingPublish";
import {
  fetchWeddingSite,
  fetchWeddingTemplates,
  previewWeddingSite,
  updateWeddingDraft,
  weddingSiteUrl,
  type ApiWeddingSite,
  type WeddingTemplate,
} from "@/lib/weddingApi";

export const Route = createFileRoute("/weddings/$siteId")({
  head: () => ({ meta: [{ title: "Edit invitation · Safwah" }] }),
  component: () => (
    <RequireAuth>
      <WeddingEditorPage />
    </RequireAuth>
  ),
});

type Content = Record<string, unknown>;
type SaveState = "idle" | "saving" | "saved" | "error";

const SAVE_DELAY = 900;
const PREVIEW_DELAY = 500;

function WeddingEditorPage() {
  const { siteId } = Route.useParams();

  const [site, setSite] = useState<ApiWeddingSite | null>(null);
  const [template, setTemplate] = useState<WeddingTemplate | null>(null);
  const [content, setContent] = useState<Content>({});

  // What actually stands between this draft and a shareable link. Fields
  // carrying a showWhen are skipped: another answer may have hidden them, and
  // an empty hidden field is not something to chase the couple about.
  const missing = useMemo(() => {
    if (!template) return [];
    return template.fields
      .filter((f) => f.required && !f.showWhen)
      .filter((f) => {
        const v = content[f.key];
        return v === undefined || v === null || String(v).trim() === "";
      })
      .map((f) => f.label.toLowerCase());
  }, [template, content]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewing, setPreviewing] = useState(false);
  const [pane, setPane] = useState<"edit" | "preview">("edit");
  const [publishOpen, setPublishOpen] = useState(false);
  // Saved is not the same as live. The published page is bytes rendered at
  // publish time, so edits do not reach guests until the couple says so —
  // and nothing on screen said that until now.
  const [unpublished, setUnpublished] = useState(false);

  // Only autosave what the couple actually touched. Loading the site sets
  // content once, and that must not count as an edit.
  const touched = useRef(false);
  // Typing faster than the network means several previews in flight. Only
  // the newest one may paint, or the panel flickers backwards.
  const previewSeq = useRef(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([fetchWeddingSite(siteId), fetchWeddingTemplates()])
      .then(([loaded, lib]) => {
        if (cancelled) return;
        const def = lib.templates.find((t) => t.id === loaded.templateId) ?? null;
        setSite(loaded);
        setTemplate(def);
        setContent(loaded.draftContent ?? {});
        if (!def) setError("This invitation uses a design that is no longer available");
      })
      .catch(() => {
        if (!cancelled) setError("Couldn't open this invitation");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [siteId]);

  // Autosave.
  useEffect(() => {
    if (!touched.current) return;
    setSaveState("saving");
    const timer = setTimeout(() => {
      updateWeddingDraft(siteId, content)
        .then(() => {
          setSaveState("saved");
          setUnpublished(true);
        })
        .catch(() => setSaveState("error"));
    }, SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [content, siteId]);

  // Preview. Runs on load too, so the couple sees their page immediately.
  useEffect(() => {
    if (loading || error) return;
    const timer = setTimeout(() => {
      const seq = ++previewSeq.current;
      setPreviewing(true);
      previewWeddingSite(siteId, content)
        .then((html) => {
          if (seq === previewSeq.current) setPreviewHtml(html);
        })
        .catch(() => {
          // A failed preview is not worth interrupting the couple. The last
          // good page stays on screen and the next keystroke tries again.
        })
        .finally(() => {
          if (seq === previewSeq.current) setPreviewing(false);
        });
    }, PREVIEW_DELAY);
    return () => clearTimeout(timer);
  }, [content, siteId, loading, error]);

  const onChange = useCallback((next: Content) => {
    touched.current = true;
    setContent(next);
  }, []);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="mt-6 h-64 animate-pulse rounded-2xl border border-border-warm bg-surface" />
      </div>
    );
  }

  if (error || !site || !template) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="rounded-2xl border border-border-warm bg-surface p-8 text-center">
          <p className="font-display text-xl text-ink">
            {error ?? "Couldn't open this invitation"}
          </p>
          <Button asChild className="mt-4">
            <Link to="/weddings">Back to my invitations</Link>
          </Button>
        </div>
      </div>
    );
  }

  const a = String(content.partner1 ?? "").trim();
  const b = String(content.partner2 ?? "").trim();
  const names = a && b ? `${a} & ${b}` : a || b || "Untitled invitation";

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <Link
        to="/weddings"
        className="inline-flex items-center gap-1.5 text-sm text-muted-ink hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        My invitations
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink sm:text-4xl">{names}</h1>
          <p className="mt-1 text-sm text-muted-ink">
            {template.name}
            {site.slug && (
              <>
                {" · "}
                <a
                  href={weddingSiteUrl(site.slug)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-ink"
                >
                  {weddingSiteUrl(site.slug)}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <SaveBadge state={saveState} />
          {/* Only once published — there is nowhere for a reply to come from
              before that, and an empty screen reads as a broken one. */}
          {site.status === "published" && (
            <Button asChild size="sm" variant="outline">
              <Link to="/weddings/$siteId/replies" params={{ siteId }}>
                <Inbox className="mr-1.5 h-4 w-4" />
                Replies
              </Link>
            </Button>
          )}
          <Button size="sm" onClick={() => setPublishOpen(true)}>
            {site.status === "published" ? "Manage link" : "Publish"}
          </Button>
        </div>
      </header>

      {site.status !== "published" && (
        <div className="mt-4 rounded-xl border border-border-warm bg-surface px-4 py-3">
          <p className="text-sm text-ink">
            Fill in your details below and watch the preview change as you type. When you're happy
            with it, publish to get a link you can send to everyone on WhatsApp.
          </p>
          <p className="mt-1.5 text-sm text-muted-ink">
            {missing.length === 0 ? (
              <>Everything required is filled in — publish whenever you're ready.</>
            ) : (
              <>
                Still needed before you can publish:{" "}
                <span className="font-medium text-ink">{missing.join(", ")}</span>. Everything else
                on this page is optional.
              </>
            )}
          </p>
        </div>
      )}

      {site.status === "published" && unpublished && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-warm bg-surface px-4 py-3">
          <p className="text-sm text-ink">Your changes aren't on your live page yet.</p>
          <Button size="sm" variant="outline" onClick={() => setPublishOpen(true)}>
            Republish
          </Button>
        </div>
      )}

      {/* One pane at a time on a phone; both at once once there is room. */}
      <div className="mt-6 flex gap-2 lg:hidden">
        {(["edit", "preview"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPane(p)}
            className={
              "rounded-full px-4 py-1.5 text-sm font-medium capitalize transition-colors " +
              (pane === p
                ? "bg-ink text-paper"
                : "border border-border-warm text-charcoal hover:bg-ink/5")
            }
          >
            {p}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
        <div className={pane === "edit" ? "" : "hidden lg:block"}>
          <WeddingForm template={template} value={content} onChange={onChange} siteId={siteId} />
        </div>

        <div className={pane === "preview" ? "" : "hidden lg:block"}>
          <div className="lg:sticky lg:top-6">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-ink">
                Preview
              </p>
              {previewing && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-ink" />}
            </div>
            <div className="overflow-hidden rounded-2xl border border-border-warm bg-surface">
              {previewHtml ? (
                <iframe
                  // Rendered by the server, exactly as it will publish. Shown
                  // in a sandbox with no same-origin access, so the page's own
                  // scripts cannot reach the builder, the token or the cookies.
                  sandbox="allow-scripts"
                  srcDoc={previewHtml}
                  title="Invitation preview"
                  className="h-[70vh] w-full border-0 bg-white"
                />
              ) : (
                <div className="flex h-[70vh] items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-ink" />
                </div>
              )}
            </div>
            <p className="mt-2 text-xs text-muted-ink">
              The RSVP form is switched off in this preview. It works on the published page.
            </p>
          </div>
        </div>
      </div>

      <WeddingPublish
        open={publishOpen}
        onOpenChange={setPublishOpen}
        site={site}
        onUpdated={(next) => {
          setSite(next);
          if (next.status === "published") setUnpublished(false);
        }}
      />
    </div>
  );
}

function SaveBadge({ state }: { state: SaveState }) {
  if (state === "idle") return null;

  if (state === "saving") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-ink">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Saving
      </span>
    );
  }

  if (state === "saved") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-ink">
        <Check className="h-3.5 w-3.5" />
        Saved
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-destructive">
      <AlertCircle className="h-3.5 w-3.5" />
      Couldn't save — your last change is still on screen
    </span>
  );
}
