import { cn } from "@/lib/utils";

const STYLES: Record<string, string> = {
  published: "bg-sage/12 text-sage",
  paid: "bg-sage/12 text-sage",
  approved: "bg-sage/12 text-sage",
  draft: "bg-navy-900/8 text-navy-900/60",
  pending: "bg-navy-900/8 text-navy-900/60",
  cancelled: "bg-ember/10 text-ember",
  failed: "bg-ember/10 text-ember",
  refunded: "bg-navy-900/8 text-navy-900/60",
  organizer: "bg-sage/12 text-sage",
  admin: "bg-ember/10 text-ember",
  buyer: "bg-navy-900/8 text-navy-900/60",
};

export function StatusBadge({ status }: { status: string }) {
  const key = status.toLowerCase();
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-xs font-medium capitalize",
        STYLES[key] ?? "bg-navy-900/8 text-navy-900/60",
      )}
    >
      {status}
    </span>
  );
}
