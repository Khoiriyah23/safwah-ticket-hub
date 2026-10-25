import { Label } from "@/components/ui/label";

export type EventOption = {
  _id: string;
  title: string;
  startDate?: string;
  status?: string;
};

type Scope = "all" | "selected";

interface Props {
  scope: Scope;
  selected: string[];
  events: EventOption[];
  loading?: boolean;
  onChange: (next: { scope: Scope; selected: string[] }) => void;
}

function shortDate(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

// Lets the organizer decide where a shop product appears: in the shop of
// every event, or only in the events they tick.
export function ProductEventsPicker({ scope, selected, events, loading, onChange }: Props) {
  function toggle(id: string) {
    const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
    onChange({ scope: "selected", selected: next });
  }

  const optionClass = (active: boolean) =>
    `flex w-full flex-col gap-0.5 rounded-xl border p-3 text-left transition-colors ${
      active ? "border-brand-purple bg-brand-purple/5" : "border-border-warm bg-surface"
    }`;

  return (
    <div className="flex flex-col gap-3">
      <div>
        <Label>Where should this product show?</Label>
        <p className="mt-0.5 text-xs text-muted-ink">
          It only appears in the shop of events that have the shop turned on.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          aria-pressed={scope === "all"}
          onClick={() => onChange({ scope: "all", selected })}
          className={optionClass(scope === "all")}
        >
          <span className="text-sm font-medium text-ink">All my events</span>
          <span className="text-xs text-muted-ink">
            Shows in every event shop, including events you create later.
          </span>
        </button>
        <button
          type="button"
          aria-pressed={scope === "selected"}
          onClick={() => onChange({ scope: "selected", selected })}
          className={optionClass(scope === "selected")}
        >
          <span className="text-sm font-medium text-ink">Only selected events</span>
          <span className="text-xs text-muted-ink">You choose exactly which events sell it.</span>
        </button>
      </div>

      {scope === "selected" && (
        <div className="flex flex-col gap-2 rounded-xl border border-border-warm bg-surface p-3">
          {loading && <p className="text-sm text-muted-ink">Loading your events…</p>}
          {!loading && events.length === 0 && (
            <p className="text-sm text-muted-ink">You don't have any events yet.</p>
          )}
          {events.map((ev) => (
            <label
              key={ev._id}
              className="flex cursor-pointer items-center gap-3 rounded-lg px-1 py-1.5 hover:bg-purple-050/60"
            >
              <input
                type="checkbox"
                checked={selected.includes(ev._id)}
                onChange={() => toggle(ev._id)}
                className="h-4 w-4 accent-brand-purple"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">{ev.title}</span>
                <span className="block text-xs text-muted-ink">
                  {[shortDate(ev.startDate), ev.status === "draft" ? "Draft" : ""]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </label>
          ))}
          {!loading && events.length > 0 && selected.length === 0 && (
            <p className="text-xs text-ember">Pick at least one event, or choose All my events.</p>
          )}
        </div>
      )}
    </div>
  );
}
