import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/ComingSoon";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Safwah Ticketing — Home" },
      { name: "description", content: "Nigeria's home for paid and invitation-only events." },
    ],
  }),
  component: Home,
});

function Home() {
  return <ComingSoon title="Home" />;
}
