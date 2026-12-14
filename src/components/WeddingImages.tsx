import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { uploadWeddingImage } from "@/lib/weddingApi";

// Phone photos from a Nigerian wedding routinely run past the 5MB the event
// cover uploader allows, and there is no resizing step in front of this.
const MAX_BYTES = 8 * 1024 * 1024;

export function WeddingImages({
  siteId,
  values,
  onValues,
  max,
}: {
  siteId: string;
  values: string[];
  onValues: (next: string[]) => void;
  max: number;
}) {
  const [busy, setBusy] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const room = Math.max(0, max - values.length);

  async function take(files: FileList | null) {
    if (!files?.length) return;

    const chosen = Array.from(files).slice(0, room);
    if (files.length > room) {
      toast.error(
        room === 0 ? "That's the most photos you can add" : `Only ${room} more will fit`,
      );
    }

    const tooBig = chosen.filter((f) => f.size > MAX_BYTES);
    if (tooBig.length) toast.error("Photos must be under 8MB each");

    const usable = chosen.filter((f) => f.size <= MAX_BYTES);
    if (!usable.length) return;

    setBusy((n) => n + usable.length);

    // One at a time rather than all at once: a couple on mobile data who
    // picks eight photos should not have eight uploads competing.
    const added: string[] = [];
    for (const file of usable) {
      try {
        added.push(await uploadWeddingImage(siteId, file));
      } catch {
        toast.error("A photo could not be uploaded");
      } finally {
        setBusy((n) => n - 1);
      }
    }

    if (added.length) onValues([...values, ...added]);
    if (input.current) input.current.value = "";
  }

  return (
    <div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {values.map((url, index) => (
          <div key={`${url}-${index}`} className="group relative">
            <img
              src={url}
              alt=""
              loading="lazy"
              className="aspect-[3/4] w-full rounded-lg border border-border-warm object-cover"
            />
            <button
              type="button"
              aria-label="Remove photo"
              onClick={() => onValues(values.filter((_, i) => i !== index))}
              className="absolute right-1 top-1 rounded-full bg-ink/70 p-1 text-paper opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}

        {busy > 0 &&
          Array.from({ length: busy }).map((_, i) => (
            <div
              key={`busy-${i}`}
              className="flex aspect-[3/4] items-center justify-center rounded-lg border border-dashed border-border-warm"
            >
              <Loader2 className="h-4 w-4 animate-spin text-muted-ink" />
            </div>
          ))}

        {room > 0 && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex aspect-[3/4] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border-warm text-muted-ink transition-colors hover:bg-ink/5 hover:text-ink"
          >
            <ImagePlus className="h-5 w-5" strokeWidth={1.5} />
            <span className="text-xs">Add</span>
          </button>
        )}
      </div>

      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple={max > 1}
        className="hidden"
        onChange={(e) => void take(e.target.files)}
      />

      {max > 1 && (
        <p className="mt-2 text-xs text-muted-ink">
          {values.length} of {max}
        </p>
      )}
    </div>
  );
}