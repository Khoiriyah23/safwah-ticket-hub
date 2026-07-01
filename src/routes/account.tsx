import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/ComingSoon";
import { RequireAuth } from "@/components/RequireAuth";

export const Route = createFileRoute("/account")({
  head: () => ({ meta: [{ title: "My Account · Safwah" }] }),
  component: () => (
    <RequireAuth>
      <ComingSoon title="My Account" />
    </RequireAuth>
  ),
});
