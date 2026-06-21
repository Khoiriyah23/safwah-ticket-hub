import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/ComingSoon";

export const Route = createFileRoute("/events/")({
  head: () => ({ meta: [{ title: "Browse Events · Safwah" }] }),
  component: () => <ComingSoon title="Browse Events" />,
});
