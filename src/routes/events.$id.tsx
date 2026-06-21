import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/ComingSoon";

export const Route = createFileRoute("/events/$id")({
  head: () => ({ meta: [{ title: "Event · Safwah" }] }),
  component: EventDetail,
});

function EventDetail() {
  const { id } = Route.useParams();
  return <ComingSoon title={`Event ${id}`} />;
}
