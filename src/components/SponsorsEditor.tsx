import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ImageUpload } from "@/components/ImageUpload";

export const SPONSOR_LABELS = ["Powered by", "Sponsored by", "In partnership with"] as const;
export const MAX_SPONSORS = 6;

export type SponsorDraft = {
  name: string;
  logoUrl: string;
  link: string;
  label: string;
  showName: boolean;
};

export const emptySponsor = (): SponsorDraft => ({
  name: "",
  logoUrl: "",
  link: "",
  label: SPONSOR_LABELS[0],
  showName: true,
});

// Drops rows the organizer added but never filled in, so they don't block saving.
export const cleanSponsorDrafts = (rows: SponsorDraft[]) =>
  rows
    .filter((s) => s.name.trim() || s.logoUrl)
    .map((s) => ({
      name: s.name.trim(),
      logoUrl: s.logoUrl,
      link: s.link.trim() || null,
      label: s.label,
      showName: s.showName,
    }));

interface SponsorsEditorProps {
  value: SponsorDraft[];
  onChange: (next: SponsorDraft[]) => void;
}

export function SponsorsEditor({ value, onChange }: SponsorsEditorProps) {
  function update(index: number, patch: Partial<SponsorDraft>) {
    onChange(value.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  function remove(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-medium text-ink">Sponsors &amp; partners (optional)</p>
        <p className="text-xs text-ink/60">
          Add a logo to credit a sponsor, such as “Powered by Raenest”. Logos show on your event
          page.
        </p>
      </div>

      {value.map((sponsor, index) => (
        <div
          key={index}
          className="flex flex-col gap-3 rounded-xl border border-border-warm bg-surface p-4"
        >
          <div className="flex items-center justify-between gap-3">
            <select
              value={sponsor.label}
              onChange={(e) => update(index, { label: e.target.value })}
              className="h-10 rounded-md border border-border-warm bg-surface px-3 text-sm text-ink"
              aria-label="Sponsor label"
            >
              {SPONSOR_LABELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => remove(index)}
              aria-label="Remove sponsor"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <Input
            placeholder="Sponsor name (e.g. Raenest)"
            value={sponsor.name}
            maxLength={60}
            onChange={(e) => update(index, { name: e.target.value })}
          />
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={sponsor.showName}
              onChange={(e) => update(index, { showName: e.target.checked })}
              className="h-4 w-4 accent-brand-purple"
            />
            Show name next to logo
          </label>
          <Input
            placeholder="Website link (optional)"
            value={sponsor.link}
            onChange={(e) => update(index, { link: e.target.value })}
          />
          <ImageUpload
            value={sponsor.logoUrl}
            onChange={(url) => update(index, { logoUrl: url })}
            folder="organizer-logos"
            label="Logo"
          />
        </div>
      ))}

      {value.length < MAX_SPONSORS && (
        <Button
          type="button"
          variant="outline"
          className="gap-2 self-start"
          onClick={() => onChange([...value, emptySponsor()])}
        >
          <Plus className="h-4 w-4" /> Add sponsor
        </Button>
      )}
    </div>
  );
}
