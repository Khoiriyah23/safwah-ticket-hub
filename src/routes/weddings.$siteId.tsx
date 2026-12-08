import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RequireAuth } from "@/components/RequireAuth";
import {
  fetchWeddingSite,
  fetchWeddingTemplates,
  weddingSiteUrl,
  type ApiWeddingSite,
  type WeddingTemplate,
  type WeddingVerse,
} from "@/lib/weddingApi";

export const Route = createFileRoute("/weddings/$siteId")({
  head: () => ({ meta: [{ title: "Edit invitation · Safwah" }] }),
  component: () => (
    <RequireAuth>
      <WeddingEditorPage />
    </RequireAuth>
  ),
});

function WeddingEditorPage() {
  const { siteId } = Route.useParams();
  const [site, setSite] = useState<ApiWeddingSite | null>(null);
  const [template, setTemplate] = useState<WeddingTemplate | null>(null);
  // Held here rather than fetched again by the preview: the builder must
  // resolve a verse row exactly the way publishSite does on the server.
  const [, setVerses] = useState<WeddingVerse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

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
        setVerses(lib.verses);
        if (!def) setError("This invitation uses a design that is no longer available");
      })
      .catch(() => {
        if (cancelled) return;
        setError("Couldn't open this invitation");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [siteId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="mt-6 h-64 animate-pulse rounded-2xl border border-border-warm bg-surface" />
      </div>
    );
  }

  if (error || !site) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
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

  const a = String(site.draftContent.partner1 ?? "").trim();
  const b = String(site.draftContent.partner2 ?? "").trim();
  const names = a && b ? `${a} & ${b}` : a || b || "Untitled invitation";

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <Link
        to="/weddings"
        className="inline-flex items-center gap-1.5 text-sm text-muted-ink hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        My invitations
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink sm:text-4xl">
            {names}
          </h1>
          <p className="mt-1 text-sm text-muted-ink">
            {template?.name ?? site.templateId}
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
      </header>

      {/* The generated form, autosave and live preview land here next. */}
      <div className="mt-8 rounded-2xl border border-dashed border-border-warm bg-surface p-12 text-center">
        <p className="font-display text-xl text-ink">
          {template ? `${template.fields.length} details to fill in` : "Design unavailable"}
        </p>
        <p className="mt-1 text-sm text-muted-ink">
          The form and live preview are the next piece of work.
        </p>
      </div>
    </div>
  );
}