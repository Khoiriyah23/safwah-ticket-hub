import { Link } from "@tanstack/react-router";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface TicketCardProps {
  title: string;
  image?: string;
  date: string; // mono — e.g. "SAT · 15MAR 2026 · 7:00 PM"
  city: string;
  type: "paid" | "invitation";
  price?: string; // e.g. "₦15,000" — required when type === "paid"
  className?: string;
  /** When provided, the entire card links to /events/:eventId */
  eventId?: string;
  /** Background the perforation notches should match — defaults to the
   * page's base background. Pass the section's own bg color (e.g.
   * "bg-brand-blush") when placing a card on a tinted section, or the
   * notch circles will show as a mismatched dot. */
  notchColor?: string;
  /** Event has finished: shows an "Event Ended" state but stays clickable. */
  ended?: boolean;
}
export function TicketCard({
  title,
  image,
  date,
  city,
  type,
  price,
  className,
  eventId,
  notchColor = "bg-paper",
  ended = false,
}: TicketCardProps) {
  const isPaid = type === "paid";

  const card = (
    <article
      className={cn(
        "ticket-shine group relative flex flex-col overflow-hidden rounded-2xl bg-surface shadow-sm transition-[transform,box-shadow] duration-[var(--motion-base)] ease-[var(--ease-standard)] hover:-translate-y-1 hover:shadow-md active:translate-y-0 active:duration-[var(--motion-instant)]",
        className,
      )}
    >
      {/* Image */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
        {image ? (
          <img
            src={image}
            alt={title}
            className="h-full w-full object-cover transition-transform duration-[var(--motion-base)] ease-[var(--ease-standard)] group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-ink/10 to-ink/5 font-display text-2xl text-ink/30">
            Event Image
          </div>
        )}
        <div className="absolute left-3 top-3">
          <Badge variant={isPaid ? "paid" : "invitation"}>
            {isPaid ? "Paid Ticket" : "Invitation Only"}
          </Badge>
        </div>
        {ended && (
          <span className="absolute right-3 top-3 rounded-full bg-ink/80 px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-white">
            Event Ended
          </span>
        )}
      </div>

      {/* Perforation: notches + dashed line */}
      <div className="relative h-4">
        {/* Left notch */}
        <span
          aria-hidden
          className={cn(
            "absolute -left-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full",
            notchColor,
          )}
        />
        {/* Right notch */}
        <span
          aria-hidden
          className={cn(
            "absolute -right-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full",
            notchColor,
          )}
        />
        {/* Dashed line */}
        <div
          aria-hidden
          className="absolute left-4 right-4 top-1/2 border-t border-dashed border-border-warm"
        />
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col gap-3 p-5 pt-3">
        <h3 className="font-display text-xl leading-tight text-ink">{title}</h3>
        <p className="font-mono text-xs uppercase tracking-wider text-muted-ink">
          {date} · {city}
        </p>
        <div className="mt-auto flex items-end justify-between pt-2">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">
              {ended ? "Status" : isPaid ? "From" : "Entry"}
            </p>
            <p className="font-display text-2xl font-bold text-ink">
              {ended ? "Event Ended" : isPaid ? (price ?? "Free") : "Free RSVP"}
            </p>
          </div>
          <span
            className={cn(
              "font-mono text-[10px] uppercase tracking-widest",
              ended ? "text-muted-ink" : isPaid ? "text-brand-purple" : "text-sage",
            )}
          >
            {ended ? "View Event →" : isPaid ? "Buy Ticket →" : "RSVP →"}
          </span>
        </div>
      </div>
    </article>
  );

  if (eventId) {
    return (
      <Link
        to="/events/$id"
        params={{ id: eventId }}
        className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-purple rounded-2xl"
      >
        {card}
      </Link>
    );
  }

  return card;
}
