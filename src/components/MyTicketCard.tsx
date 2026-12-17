import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { formatEventDate, naira, type ApiTicket } from "@/lib/api";
import { cn } from "@/lib/utils";

export function MyTicketCard({ ticket }: { ticket: ApiTicket }) {
  const isPaid = ticket.ticketType === "paid";
  const { eventSnapshot: ev, tierSnapshot: tier } = ticket;
  const priceNaira = Math.round((tier?.price ?? 0) / 100);

  return (
    <article className="ticket-shine flex h-36 overflow-hidden rounded-2xl bg-surface shadow-sm transition-shadow hover:shadow-md">
      {/* Left image */}
      <div className="relative h-full w-[30%] shrink-0 bg-muted">
        {ev.coverImage ? (
          <img src={ev.coverImage} alt={ev.title} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-ink/10 to-ink/5 font-display text-sm text-ink/30">
            Event
          </div>
        )}
        <div className="absolute bottom-2 left-2">
          <span
            className={cn(
              "rounded-md px-2 py-1 font-mono text-[9px] uppercase tracking-widest text-white shadow-sm",
              isPaid ? "bg-brand-purple" : "bg-sage",
            )}
          >
            {isPaid ? "Paid Ticket" : "Invitation"}
          </span>
        </div>
      </div>

      {/* Right content */}
      <div className="flex min-w-0 flex-1 items-stretch gap-3 p-4 sm:gap-4 sm:p-5">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <h3 className="line-clamp-2 font-display text-base font-semibold leading-tight text-ink sm:text-lg">
            {ev.title}
          </h3>
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-ink">
            {formatEventDate(ev.startDate)}
          </p>
          <p className="truncate text-xs text-muted-ink">
            {[ev.venueName, ev.city].filter(Boolean).join(", ")}
          </p>
          <div className="mt-1">
            <span className="inline-block rounded-full bg-ink px-2.5 py-0.5 text-[10px] font-medium text-paper">
              {tier?.name}
            </span>
          </div>
        </div>

        <div className="flex min-w-0 shrink-0 flex-col items-end justify-between gap-2 text-right">
          <p
            className={cn("font-display text-lg font-semibold", isPaid ? "text-ink" : "text-sage")}
          >
            {isPaid ? naira(priceNaira) : "Free"}
          </p>
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                "inline-block h-1.5 w-1.5 rounded-full",
                ticket.isCheckedIn ? "bg-sage" : "bg-muted-ink/50",
              )}
            />
            <span
              className={cn(
                "text-[10px] font-medium",
                ticket.isCheckedIn ? "text-sage" : "text-muted-ink",
              )}
            >
              {ticket.isCheckedIn ? "Checked In" : "Not yet scanned"}
            </span>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="whitespace-nowrap px-2.5 text-xs sm:px-3 sm:text-sm"
          >
            <Link to="/tickets/$ticketCode" params={{ ticketCode: ticket.ticketCode }}>
              View Ticket
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
