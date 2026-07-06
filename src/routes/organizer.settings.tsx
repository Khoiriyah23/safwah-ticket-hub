import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/organizer/settings")({
  head: () => ({ meta: [{ title: "Settings · Organizer · Safwah" }] }),
  component: () => (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-2 rounded-2xl border border-border-warm bg-surface p-10 text-center">
      <p className="font-display text-2xl text-ink">Settings</p>
      <p className="text-sm text-muted-ink">
        Organizer settings will arrive in a later phase.
      </p>
    </div>
  ),
});
