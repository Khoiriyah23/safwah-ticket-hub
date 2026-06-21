import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/ComingSoon";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Log In · Safwah" }] }),
  component: () => <ComingSoon title="Log In" />,
});
