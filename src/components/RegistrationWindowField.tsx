import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { DatePick, TimeSelect } from "@/components/ScheduleField";
import { addMinutes, joinValue, splitValue, toDateKey } from "@/lib/scheduleTime";

interface RegistrationWindowFieldProps {
  opensAt: string; // "YYYY-MM-DDTHH:mm" or ""
  closesAt: string; // "YYYY-MM-DDTHH:mm" or ""
  eventStart: string; // used for the "before the event" chips
  eventEnd: string; // registration can never run past this
  applicationGated?: boolean; // wording: applications instead of RSVPs
  defaultExpanded?: boolean; // start with the pickers visible
  onOpensChange: (value: string) => void;
  onClosesChange: (value: string) => void;
}

const pad = (n: number): string => String(n).padStart(2, "0");

const nowValue = (): string => {
  const n = new Date();
  return `${toDateKey(n)}T${pad(n.getHours())}:${pad(n.getMinutes())}`;
};

/**
 * Optional registration window for a FREE event: when people can start
 * claiming (or applying) and when that stops. Collapsed behind one line of
 * text until the organizer asks for it, so the common case needs nothing.
 */
export function RegistrationWindowField({
  opensAt,
  closesAt,
  eventStart,
  eventEnd,
  applicationGated,
  defaultExpanded,
  onOpensChange,
  onClosesChange,
}: RegistrationWindowFieldProps) {
  const noun = applicationGated ? "applications" : "RSVPs";
  const open = splitValue(opensAt);
  const close = splitValue(closesAt);
  const evStart = splitValue(eventStart);
  const evEnd = splitValue(eventEnd);
  const hasValues = !!opensAt || !!closesAt;
  const [expanded, setExpanded] = useState(hasValues || !!defaultExpanded);

  // A restored draft or a saved event with dates should show them.
  useEffect(() => {
    if (hasValues) setExpanded(true);
  }, [hasValues]);

  if (!expanded) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-ink/15 px-3 py-2">
        <p className="text-xs text-muted-ink">
          No registration dates set. {noun[0].toUpperCase() + noun.slice(1)} open when the event is
          published and close when it ends.
        </p>
        <Button type="button" variant="ghost" size="sm" onClick={() => setExpanded(true)}>
          Set registration dates
        </Button>
      </div>
    );
  }

  function pickOpenDate(key: string) {
    onOpensChange(joinValue(key, open.time || "09:00"));
  }

  function pickCloseDate(key: string) {
    const fallback = evEnd.date === key && evEnd.time ? evEnd.time : "23:00";
    onClosesChange(joinValue(key, close.time || fallback));
  }

  const shiftStart = (minutes: number): string => {
    if (!evStart.date || !evStart.time) return "";
    const r = addMinutes(evStart.date, evStart.time, minutes);
    return joinValue(r.date, r.time);
  };

  const closeChips = [
    { label: "1 hour before the event", value: shiftStart(-60) },
    { label: "Day before the event", value: shiftStart(-1440) },
  ].filter((c) => !!c.value);

  const now = nowValue();
  const closesBeforeOpens = !!opensAt && !!closesAt && closesAt <= opensAt;
  const pastEventEnd =
    !!eventEnd && ((!!opensAt && opensAt > eventEnd) || (!!closesAt && closesAt > eventEnd));

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-ink/10 p-3">
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-ink">Registration opens</span>
        <div className="grid gap-2 sm:grid-cols-[1fr_9rem]">
          <DatePick
            value={open.date}
            onPick={pickOpenDate}
            placeholder="When the event is published"
          />
          <TimeSelect
            value={open.time}
            onChange={(t) => onOpensChange(joinValue(open.date, t))}
            disabled={!open.date}
          />
        </div>
        {open.date && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpensChange("")}>
              On publish
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-ink">Registration closes</span>
        <div className="grid gap-2 sm:grid-cols-[1fr_9rem]">
          <DatePick
            value={close.date}
            onPick={pickCloseDate}
            minKey={open.date || undefined}
            placeholder="When the event ends"
          />
          <TimeSelect
            value={close.time}
            onChange={(t) => onClosesChange(joinValue(close.date, t))}
            disabled={!close.date}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {close.date && (
            <Button type="button" variant="outline" size="sm" onClick={() => onClosesChange("")}>
              When the event ends
            </Button>
          )}
          {closeChips.map((c) => (
            <Button
              key={c.label}
              type="button"
              variant="outline"
              size="sm"
              disabled={c.value <= now || (!!opensAt && c.value <= opensAt)}
              onClick={() => onClosesChange(c.value)}
            >
              {c.label}
            </Button>
          ))}
        </div>
      </div>

      {closesBeforeOpens && (
        <p className="text-xs text-ember">Registration must close after it opens.</p>
      )}
      {pastEventEnd && (
        <p className="text-xs text-ember">Registration dates must fall before the event ends.</p>
      )}

      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            onOpensChange("");
            onClosesChange("");
            setExpanded(false);
          }}
        >
          Remove registration dates
        </Button>
      </div>
    </div>
  );
}
