import { createFileRoute, Outlet } from "@tanstack/react-router";
import { RequireAuth } from "@/components/RequireAuth";
import { OrganizerLayout } from "@/components/OrganizerLayout";

export const Route = createFileRoute("/organizer")({
  head: () => ({ meta: [{ title: "Organizer Dashboard · Safwah" }] }),
  component: () => (
    <RequireAuth role={["organizer"]}>
      <OrganizerLayout>
        <Outlet />
      </OrganizerLayout>
    </RequireAuth>
  ),
});
