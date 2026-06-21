import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/ComingSoon";

export const Route = createFileRoute("/register")({
  head: () => ({ meta: [{ title: "Sign Up · Safwah" }] }),
  component: () => <ComingSoon title="Create Account" />,
});
