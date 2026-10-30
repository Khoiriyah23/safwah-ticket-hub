import { useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";

const MAX_LENGTH = 60;
const MIN_LENGTH = 3;

/** Same rules as the server: lowercase letters, numbers and single hyphens. */
export function toSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_LENGTH)
    .replace(/-+$/g, "");
}

// While typing, keep a trailing hyphen so "my-" can become "my-event".
const toTypingSlug = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+/, "")
    .slice(0, MAX_LENGTH);

type SlugCheck = {
  available: boolean;
  slug: string;
  reason?: "too_short" | "reserved" | "taken";
  suggestion?: string;
};

type Status =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "done"; check: SlugCheck }
  | { kind: "error" };

/**
 * The event link organizers share. Follows the title until they edit it,
 * checks availability as they type, and quietly picks a free version
 * (for example my-event-2) while they have not touched it themselves.
 */
export function EventLinkField({
  title,
  value,
  onChange,
}: {
  title: string;
  value: string;
  onChange: (slug: string) => void;
}) {
  const touched = useRef(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  // Follow the title until the organizer edits the link themselves.
  useEffect(() => {
    if (!touched.current) onChange(toSlug(title));
  }, [title, onChange]);

  // Debounced availability check.
  useEffect(() => {
    const clean = toSlug(value);
    if (clean.length < MIN_LENGTH) {
      setStatus({ kind: "idle" });
      return;
    }
    setStatus({ kind: "checking" });
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch<SlugCheck & { success: boolean }>(
          `/api/event-slugs/check?slug=${encodeURIComponent(clean)}`,
        );
        if (cancelled) return;
        if (!res.available && res.suggestion && !touched.current) {
          onChange(res.suggestion); // untouched: move to the free version
          return;
        }
        setStatus({ kind: "done", check: res });
      } catch {
        if (!cancelled) setStatus({ kind: "error" });
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value, onChange]);

  const clean = toSlug(value);
  let note: ReactNode = null;
  if (clean.length > 0 && clean.length < MIN_LENGTH) {
    note = <span className="text-muted-ink">Use at least {MIN_LENGTH} characters.</span>;
  } else if (status.kind === "checking") {
    note = (
      <span className="inline-flex items-center gap-1 text-muted-ink">
        <Loader2 className="h-3 w-3 animate-spin" /> Checking…
      </span>
    );
  } else if (status.kind === "done" && status.check.available) {
    note = <span className="text-sage">Available</span>;
  } else if (status.kind === "done") {
    const { reason, suggestion } = status.check;
    note = (
      <span className="text-ember">
        {reason === "reserved" ? "That link is reserved." : "That link is already taken."}
        {suggestion && (
          <button
            type="button"
            className="ml-1 underline"
            onClick={() => {
              touched.current = true;
              onChange(suggestion);
            }}
          >
            Use {suggestion}
          </button>
        )}
      </span>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Input
        value={value}
        placeholder="your-event-name"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        onChange={(e) => {
          touched.current = true;
          onChange(toTypingSlug(e.target.value));
        }}
        onBlur={() => onChange(toSlug(value))}
      />
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
        <p className="break-all font-mono text-muted-ink">
          safwahtickets.com/events/<span className="text-ink">{clean || "your-event-name"}</span>
        </p>
        {note}
      </div>
    </div>
  );
}
