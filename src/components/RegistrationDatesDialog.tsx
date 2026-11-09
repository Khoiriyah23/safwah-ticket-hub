import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RegistrationWindowField } from "@/components/RegistrationWindowField";
import type { OrganizerEvent } from "@/lib/api";

const pad = (n: number): string => String(n).padStart(2, "0");

// ISO string from the API -> "YYYY-MM-DDTHH:mm" in the organizer's local time.
function toLocalInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface RegistrationDatesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event: OrganizerEvent;
  onSave: (id: string, start: string | null, end: string | null) => Promise<boolean>;
}

/**
 * Lets an organizer change a free event's registration window at any time,
 * including after people have already claimed (the edit page is locked by then).
 * Existing tickets and applications are never affected.
 */
export function RegistrationDatesDialog({
  open,
  onOpenChange,
  event,
  onSave,
}: RegistrationDatesDialogProps) {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setStart(toLocalInput(event.registrationStartDate));
      setEnd(toLocalInput(event.registrationEndDate));
    }
  }, [open, event.registrationStartDate, event.registrationEndDate]);

  const eventStart = toLocalInput(event.startDate);
  const eventEnd = toLocalInput(event.endDate);
  const invalid =
    (!!start && !!end && end <= start) ||
    (!!eventEnd && ((!!start && start > eventEnd) || (!!end && end > eventEnd)));

  async function handleSave() {
    setSaving(true);
    const ok = await onSave(
      event._id,
      start ? new Date(start).toISOString() : null,
      end ? new Date(end).toISOString() : null,
    );
    setSaving(false);
    if (ok) onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registration dates</DialogTitle>
          <DialogDescription>
            Choose when people can start and stop claiming a spot. Tickets already issued and
            applications already received are not affected.
          </DialogDescription>
        </DialogHeader>

        <RegistrationWindowField
          opensAt={start}
          closesAt={end}
          eventStart={eventStart}
          eventEnd={eventEnd}
          applicationGated={!!event.applicationRequired}
          onOpensChange={setStart}
          onClosesChange={setEnd}
          defaultExpanded
        />

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={saving || invalid}>
            {saving ? "Saving…" : "Save dates"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
