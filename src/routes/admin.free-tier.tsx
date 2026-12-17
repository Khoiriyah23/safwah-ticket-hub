import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/api";

export const Route = createFileRoute("/admin/free-tier")({
  head: () => ({ meta: [{ title: "Free Tier · Admin · Safwah" }] }),
  component: AdminFreeTierPage,
});

type FreeTierSettings = {
  freeTierEnabled: boolean;
  freeEventsPerOrganizer: number;
  freeGuestsPerEvent: number;
};

function AdminFreeTierPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [events, setEvents] = useState("5");
  const [guests, setGuests] = useState("100");

  useEffect(() => {
    apiFetch<{ settings: FreeTierSettings }>("/api/admin/free-tier-settings")
      .then((res) => {
        setEnabled(res.settings.freeTierEnabled);
        setEvents(String(res.settings.freeEventsPerOrganizer));
        setGuests(String(res.settings.freeGuestsPerEvent));
      })
      .catch(() => toast.error("Couldn't load the free tier settings."))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave() {
    const eventsNum = Number(events);
    const guestsNum = Number(guests);

    if (!Number.isInteger(eventsNum) || eventsNum < 0 || eventsNum > 100) {
      toast.error("Free events per organizer must be a whole number from 0 to 100.");
      return;
    }
    if (!Number.isInteger(guestsNum) || guestsNum < 0 || guestsNum > 5000) {
      toast.error("Default capacity must be a whole number from 0 to 5000.");
      return;
    }

    setSaving(true);
    try {
      await apiFetch("/api/admin/free-tier-settings", {
        method: "PATCH",
        body: JSON.stringify({
          freeTierEnabled: enabled,
          freeEventsPerOrganizer: eventsNum,
          freeGuestsPerEvent: guestsNum,
        }),
      });
      toast.success("Free tier settings saved.");
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Couldn't save the settings.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl text-ink sm:text-3xl">Free tier</h1>
        <p className="mt-2 text-sm text-muted-ink">
          Lets organizers publish free (invitation) events without buying a guest package. Changes
          apply the next time an organizer publishes.
        </p>
      </div>

      <div className="flex flex-col gap-5 rounded-2xl border border-border-warm bg-surface p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 rounded-lg border border-border-warm p-3">
          <div>
            <p className="text-sm font-medium text-ink">Free tier enabled</p>
            <p className="text-xs text-muted-ink">
              Turn this off when you're ready to start charging. Organizers keep any events they
              already published.
            </p>
          </div>
          <Switch checked={enabled} onCheckedChange={setEnabled} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Free events per organizer</Label>
            <Input
              className="mt-1 h-11"
              type="number"
              min={0}
              max={100}
              step={1}
              value={events}
              onChange={(e) => setEvents(e.target.value)}
            />
            <p className="mt-1 text-xs text-muted-ink">
              Lifetime total. Deleting an event doesn't refund one.
            </p>
          </div>
          <div>
            <Label>Default capacity per free event</Label>
            <Input
              className="mt-1 h-11"
              type="number"
              min={0}
              max={5000}
              step={1}
              value={guests}
              onChange={(e) => setGuests(e.target.value)}
            />
            <p className="mt-1 text-xs text-muted-ink">
              Used when an organizer doesn't set their own attendee number.
            </p>
          </div>
        </div>

        <div className="rounded-lg bg-brand-purple/5 p-3 text-sm text-ink">
          {enabled
            ? `Each organizer gets ${events || 0} free event${Number(events) === 1 ? "" : "s"}. Organizers choose how many attendees each event takes — ${guests || 0} is the default when they don't. Once the free events are used up, a guest package is needed to publish more.`
            : "The free tier is off. Every invitation event needs a guest package before it can be published."}
        </div>

        <div className="rounded-lg border border-border-warm p-3 text-xs text-muted-ink">
          Includes free RSVP events and events that require applications. Events that issue tickets
          in bulk are never free. They always pay through guest packages.
        </div>

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving} className="gap-2">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save settings
          </Button>
        </div>
      </div>
    </div>
  );
}
