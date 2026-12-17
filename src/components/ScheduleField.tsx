import { useEffect, useState } from "react";
import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  DEFAULT_START,
  TIME_OPTIONS,
  addMinutes,
  defaultStartFor,
  fromDateKey,
  joinValue,
  label12,
  splitValue,
  toDateKey,
  upcomingSaturday,
} from "@/lib/scheduleTime";

interface ScheduleFieldProps {
  startDate: string; // "YYYY-MM-DDTHH:mm"
  endDate: string; // "YYYY-MM-DDTHH:mm"
  onStartChange: (value: string) => void;
  onEndChange: (value: string) => void;
}

export function DatePick({
  value,
  onPick,
  minKey,
  placeholder,
}: {
  value: string;
  onPick: (key: string) => void;
  minKey?: string;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = value ? fromDateKey(value) : undefined;
  const min = minKey ? fromDateKey(minKey) : fromDateKey(toDateKey(new Date()));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn(
            "w-full justify-start text-left font-normal",
            !selected && "text-muted-ink",
          )}
        >
          <CalendarIcon className="h-4 w-4" />
          {selected ? format(selected, "EEE, d MMM yyyy") : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          onSelect={(d) => {
            if (!d) return;
            onPick(toDateKey(d));
            setOpen(false);
          }}
          disabled={{ before: min }}
        />
      </PopoverContent>
    </Popover>
  );
}

export function TimeSelect({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (time: string) => void;
  disabled?: boolean;
}) {
  // Keep an odd time from an older draft (for example 19:15) selectable.
  const options =
    value && !TIME_OPTIONS.includes(value) ? [...TIME_OPTIONS, value].sort() : TIME_OPTIONS;
  return (
    <select
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-xl border border-ink/20 bg-transparent px-3 py-2 text-sm text-ink disabled:opacity-50"
    >
      {!value && <option value="">Select</option>}
      {options.map((t) => (
        <option key={t} value={t}>
          {label12(t)}
        </option>
      ))}
    </select>
  );
}

/**
 * One date and two times for a normal event, with smart defaults:
 * picking a day fills in a start (and end two hours later), changing the
 * start moves the end, and a second date only appears if the event ends
 * on another day. It reads and writes the same "YYYY-MM-DDTHH:mm" strings
 * as before, so drafts, validation and publishing are unchanged.
 */
export function ScheduleField({
  startDate,
  endDate,
  onStartChange,
  onEndChange,
}: ScheduleFieldProps) {
  const start = splitValue(startDate);
  const end = splitValue(endDate);
  const differentDay = !!end.date && end.date !== start.date;
  const [showEndDate, setShowEndDate] = useState(differentDay);

  // A restored draft or a late-night event can end on another day.
  useEffect(() => {
    if (differentDay) setShowEndDate(true);
  }, [differentDay]);

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const saturday = upcomingSaturday();
  const chips: { label: string; date: Date }[] = [
    { label: "Today", date: new Date() },
    { label: "Tomorrow", date: tomorrow },
    ...(toDateKey(saturday) !== toDateKey(tomorrow) ? [{ label: "Saturday", date: saturday }] : []),
  ];

  function pickStartDate(key: string) {
    const startTime = start.time || defaultStartFor(key);
    onStartChange(joinValue(key, startTime));

    const keepEndDay = showEndDate && !!end.date && end.date >= key;
    const endDay = keepEndDay ? end.date : key;
    const endTimeOk = !!end.time && (endDay > key || end.time > startTime);
    if (endTimeOk) {
      onEndChange(joinValue(endDay, end.time));
    } else {
      const e = addMinutes(key, startTime, 120);
      onEndChange(joinValue(keepEndDay ? endDay : e.date, e.time));
    }
  }

  function changeStartTime(time: string) {
    onStartChange(joinValue(start.date, time));
    const sameDay = (end.date || start.date) === start.date;
    if (!end.time || (sameDay && end.time <= time)) {
      const e = addMinutes(start.date, time, 120);
      onEndChange(joinValue(e.date, e.time));
    }
  }

  function changeEndTime(time: string) {
    onEndChange(joinValue(end.date || start.date, time));
  }

  function pickEndDate(key: string) {
    const fallback = addMinutes(start.date, start.time || DEFAULT_START, 120).time;
    onEndChange(joinValue(key, end.time || fallback));
  }

  function toggleEndDate(on: boolean) {
    setShowEndDate(on);
    if (!on && start.date) {
      const fallback = addMinutes(start.date, start.time || DEFAULT_START, 120).time;
      const time = end.time && end.time > (start.time || "") ? end.time : fallback;
      onEndChange(joinValue(start.date, time));
    }
  }

  const endBeforeStart = !!startDate && !!endDate && endDate <= startDate;
  const summary =
    start.date && start.time && end.date && end.time && !endBeforeStart
      ? differentDay
        ? `${format(fromDateKey(start.date), "EEE d MMM")}, ${label12(start.time)} to ${format(fromDateKey(end.date), "EEE d MMM")}, ${label12(end.time)}`
        : `${format(fromDateKey(start.date), "EEEE, d MMMM yyyy")}, ${label12(start.time)} to ${label12(end.time)}`
      : "";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <DatePick value={start.date} onPick={pickStartDate} placeholder="Pick a date" />
        <div className="flex flex-wrap gap-2">
          {chips.map((c) => (
            <Button
              key={c.label}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => pickStartDate(toDateKey(c.date))}
            >
              {c.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-muted-ink">Starts</span>
          <TimeSelect value={start.time} onChange={changeStartTime} disabled={!start.date} />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-muted-ink">Ends</span>
          <TimeSelect value={end.time} onChange={changeEndTime} disabled={!start.date} />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-ink">Ends on a different day</span>
        <Switch checked={showEndDate} onCheckedChange={toggleEndDate} disabled={!start.date} />
      </div>

      {showEndDate && start.date && (
        <DatePick
          value={end.date}
          onPick={pickEndDate}
          minKey={start.date}
          placeholder="Pick the end date"
        />
      )}

      {endBeforeStart && <p className="text-xs text-ember">The end must be after the start.</p>}
      {summary && <p className="text-xs text-muted-ink">{summary}</p>}
    </div>
  );
}
