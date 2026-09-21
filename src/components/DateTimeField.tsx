import { format } from "date-fns";
import { toast } from "sonner";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface DateTimeFieldProps {
  value: string; // same "YYYY-MM-DDTHH:mm" shape datetime-local produced
  onChange: (value: string) => void;
  disabled?: boolean;
}

function parseValue(value: string): { date: Date | undefined; time: string } {
  if (!value) return { date: undefined, time: "" };
  const [datePart, timePart] = value.split("T");
  const [y, m, d] = datePart.split("-").map(Number);
  return {
    date: y && m && d ? new Date(y, m - 1, d) : undefined,
    time: timePart ?? "",
  };
}

function combine(date: Date | undefined, time: string): string {
  if (!date) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const t = time || "00:00";
  return `${y}-${m}-${d}T${t}`;
}

export function DateTimeField({ value, onChange, disabled }: DateTimeFieldProps) {
  const { date, time } = parseValue(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  function handleSelect(d: Date | undefined) {
    if (d && d < today) {
      toast.error("You can't pick a date in the past.");
      return;
    }
    onChange(combine(d, time));
  }

  return (
    <div className="flex flex-col gap-2">
      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            className={cn(
              "flex-1 justify-start text-left font-normal",
              !date && "text-muted-ink"
            )}
          >
            <CalendarIcon className="h-4 w-4" />
            {date ? format(date, "PPP") : "Pick a date"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={date}
            onSelect={handleSelect}
            disabled={{ before: today }}
          />
        </PopoverContent>
      </Popover>
      <input
        type="time"
        value={time}
        onChange={(e) => onChange(combine(date, e.target.value))}
        disabled={disabled || !date}
        className="w-40 min-w-[9.5rem] rounded-xl border border-ink/20 bg-transparent px-3 py-2 text-sm text-ink disabled:opacity-50"
      />
    </div>
  );
}