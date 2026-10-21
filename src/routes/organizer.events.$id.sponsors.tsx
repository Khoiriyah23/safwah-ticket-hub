import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch, type EventSponsor } from "@/lib/api";
import {
  SponsorsEditor,
  cleanSponsorDrafts,
  type SponsorDraft,
} from "@/components/SponsorsEditor";

export const Route = createFileRoute("/organizer/events/$id/sponsors")({
  head: () => ({ meta: [{ title: "Event Sponsors · Safwah" }] }),
  component: SponsorsPage,
});

function SponsorsPage() {
  const { id } = Route.useParams();
  const [title, setTitle] = useState("");
  const [sponsors, setSponsors] = useState<SponsorDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(null);
    apiFetch<{ event: { title: string; sponsors?: EventSponsor[] } }>(`/api/events/${id}`)
      .then((res) => {
        setTitle(res.event.title);
        setSponsors(
          (res.event.sponsors ?? []).map((s) => ({
            name: s.name,
            logoUrl: s.logoUrl,
            link: s.link ?? "",
            label: s.label,
            showName: s.showName !== false,
          })),
        );
      })
      .catch(() => setError("Couldn't load this event. Please try again."))
      .finally(() => setLoading(false));
  }, [id]);

  async function handleSave() {
    setSaving(true);
    try {
      await apiFetch(`/api/events/${id}/sponsors`, {
        method: "PATCH",
        body: JSON.stringify({ sponsors: cleanSponsorDrafts(sponsors) }),
      });
      toast.success("Sponsors saved.");
    } catch (err) {
      toast.error(
        (err as { message?: string })?.message ?? "Couldn't save sponsors. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <Link
          to="/organizer"
          className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-ink hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" /> My Events
        </Link>
        <h1 className="font-display text-3xl text-ink sm:text-4xl">Sponsors</h1>
        {title && <p className="mt-1 text-sm text-muted-ink">{title}</p>}
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-sm text-muted-ink">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
        </div>
      )}

      {error && <p className="text-sm text-ember">{error}</p>}

      {!loading && !error && (
        <div className="flex flex-col gap-5 rounded-2xl border border-border-warm bg-surface p-6">
          <SponsorsEditor value={sponsors} onChange={setSponsors} />
          <p className="text-xs text-muted-ink">
            Changes go live on your event page right away, including on published events.
          </p>
          <div className="flex justify-end">
            <Button type="button" onClick={handleSave} disabled={saving} className="gap-2">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save sponsors
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
