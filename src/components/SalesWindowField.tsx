import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { DatePick, TimeSelect } from "@/components/ScheduleField";
import { addMinutes, joinValue, splitValue, toDateKey } from "@/lib/scheduleTime";

interface SalesWindowFieldProps {
  salesStart: string; // "YYYY-MM-DDTHH:mm" or ""
  salesEnd: string; // "YYYY-MM-DDTHH:mm" or ""
  eventStart: string; // the event's start, used for the "before the event" chips
  onStartChange: (value: string) => void;
  onEndChange: (value: string) => void;
}

const pad = (n: number): string => String(n).padStart(2, "0");

const nowValue = (): string => {
  const n = new Date();
  return `${toDateKey(n)}T${pad(n.getHours())}:${pad(n.getMinutes())}`;
};

/**
 * Optional sales window for a ticket tier. Hidden behind one line of text
 * until the organizer asks for it, so the common case needs nothing filled in.
 */
export function SalesWindowField({
  salesStart,
  salesEnd,
  eventStart,
  onStartChange,
  onEndChange,
}: SalesWindowFieldProps) {
  const start = splitValue(salesStart);
  const end = splitValue(salesEnd);
  const ev = splitValue(eventStart);
  const hasValues = !!salesStart || !!salesEnd;
  const [open, setOpen] = useState(hasValues);

  // A restored draft with dates should show them.
  useEffect(() => {
    if (hasValues) setOpen(true);
  }, [hasValues]);

  if (!open) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-ink/15 px-3 py-2">
        <p className="text-xs text-muted-ink">
          No sales dates set. Tickets go on sale when the event is published and close when it
          starts.
        </p>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
          Set sales dates
        </Button>
      </div>
    );
  }

  function pickStartDate(key: string) {
    onStartChange(joinValue(key, start.time || "09:00"));
  }

  function pickEndDate(key: string) {
    const fallback = ev.date === key && ev.time ? ev.time : "23:00";
    onEndChange(joinValue(key, end.time || fallback));
  }

  const shiftEvent = (minutes: number): string => {
    if (!ev.date || !ev.time) return "";
    const r = addMinutes(ev.date, ev.time, minutes);
    return joinValue(r.date, r.time);
  };

  const closeChips = [
    { label: "1 hour before", value: shiftEvent(-60) },
    { label: "Day before", value: shiftEvent(-1440) },
  ].filter((c) => !!c.value);

  const now = nowValue();
  const endBeforeStart = !!salesStart && !!salesEnd && salesEnd <= salesStart;

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-ink/10 p-3">
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-ink">Sales open</span>
        <div className="grid gap-2 sm:grid-cols-[1fr_9rem]">
          <DatePick
            value={start.date}
            onPick={pickStartDate}
            placeholder="When the event is published"
          />
          <TimeSelect
            value={start.time}
            onChange={(t) => onStartChange(joinValue(start.date, t))}
            disabled={!start.date}
          />
        </div>
        {start.date && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onStartChange("")}>
              On publish
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-ink">Sales close</span>
        <div className="grid gap-2 sm:grid-cols-[1fr_9rem]">
          <DatePick
            value={end.date}
            onPick={pickEndDate}
            minKey={start.date || undefined}
            placeholder="When the event starts"
          />
          <TimeSelect
            value={end.time}
            onChange={(t) => onEndChange(joinValue(end.date, t))}
            disabled={!end.date}
          />
        </div>
        {closeChips.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {end.date && (
              <Button type="button" variant="outline" size="sm" onClick={() => onEndChange("")}>
                When the event starts
              </Button>
            )}
            {closeChips.map((c) => (
              <Button
                key={c.label}
                type="button"
                variant="outline"
                size="sm"
                disabled={c.value <= now || (!!salesStart && c.value <= salesStart)}
                onClick={() => onEndChange(c.value)}
              >
                {c.label}
              </Button>
            ))}
          </div>
        )}
      </div>

      {endBeforeStart && <p className="text-xs text-ember">Sales must close after they open.</p>}

      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            onStartChange("");
            onEndChange("");
            setOpen(false);
          }}
        >
          Remove sales dates
        </Button>
      </div>
    </div>
  );
}
