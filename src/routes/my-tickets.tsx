import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/ComingSoon";
import { RequireAuth } from "@/components/RequireAuth";

export const Route = createFileRoute("/my-tickets")({
  head: () => ({ meta: [{ title: "My Tickets · Safwah" }] }),
  component: () => (
    <RequireAuth>
      <ComingSoon title="My Tickets" />
    </RequireAuth>
  ),
});
