import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/ComingSoon";
import { RequireAuth } from "@/components/RequireAuth";

export const Route = createFileRoute("/organizer")({
  head: () => ({ meta: [{ title: "Organizer Dashboard · Safwah" }] }),
  component: () => (
    <RequireAuth role="organizer">
      <ComingSoon title="Organizer Dashboard" />
    </RequireAuth>
  ),
});
