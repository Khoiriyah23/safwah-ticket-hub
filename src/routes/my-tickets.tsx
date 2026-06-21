import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/ComingSoon";

export const Route = createFileRoute("/my-tickets")({
  head: () => ({ meta: [{ title: "My Tickets · Safwah" }] }),
  component: () => <ComingSoon title="My Tickets" />,
});
