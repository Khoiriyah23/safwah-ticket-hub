import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/ComingSoon";

export const Route = createFileRoute("/organizer")({
  head: () => ({ meta: [{ title: "Organizer Dashboard · Safwah" }] }),
  component: () => <ComingSoon title="Organizer Dashboard" />,
});
