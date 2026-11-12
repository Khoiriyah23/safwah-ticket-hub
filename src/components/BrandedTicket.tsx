import { formatEventDate, type ApiTicket } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * Branded Safwah ticket: cover-tinted header with logo + event name,
 * real notched perforation, QR stub, and a stamp when the ticket is used.
 *
 * The outer wrapper keeps id="ticket-card" (the Save to Photos button
 * captures it) and a bg-paper backing so the notch circles match the
 * saved image as well as the page.
 */
export function BrandedTicket({
  ticket,
  ref,
}: {
  ticket: ApiTicket;
  ref?: React.RefObject<HTMLDivElement | null>;
}) {
  const { eventSnapshot: ev, tierSnapshot: tier, buyerSnapshot: buyer } = ticket;
  const isCheckedIn = !!ticket.isCheckedIn;
  const statusLabel = isCheckedIn
    ? "Used"
    : ticket.status === "active"
      ? "Valid"
      : ticket.status;
  const place = [ev.venueName, ev.city].filter(Boolean).join(", ");
  const groupSize = tier?.groupSize ?? 1;
  const typeLabel =
    groupSize > 1 ? (tier?.name ?? "Ticket") + " \u00b7 Group of " + groupSize : (tier?.name ?? "Ticket");

  return (
    <div ref={ref} id="ticket-card" className="bg-paper p-3">
      <div className="relative overflow-hidden rounded-3xl bg-surface shadow-md">
        {/* Top edge accent */}
        <div className="h-1.5 w-full bg-gradient-to-r from-brand-purple via-sage to-brand-purple" />

        {/* Header: banner on top, title on a solid band below, so the text stays readable on any artwork */}
        <div className="bg-ink">
          <div className="relative h-44 overflow-hidden">
            {ev.coverImage ? (
              <img
                src={ev.coverImage}
                alt=""
                className="absolute inset-0 h-full w-full object-cover opacity-80"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-brand-purple to-ink" />
            )}
            <div className="absolute inset-0 bg-ink/25" />
            <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-ink to-transparent" />
            <div className="absolute inset-x-0 bottom-0 h-0.5 bg-ink" />

            <div className="relative flex items-start justify-between px-5 pt-5">
              <span className="inline-flex items-center rounded-full bg-white px-3 py-1.5 shadow-sm">
                <img src="/logo.svg" alt="Safwah Ticketing" className="h-6 w-auto" />
              </span>
              <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-ink shadow-sm">
                {tier?.name ?? "Ticket"}
              </span>
            </div>
          </div>

          <div className="px-6 pb-7 pt-1">
            <h1
              className={cn(
                "break-words font-display font-semibold leading-tight text-white",
                ev.title.length > 36 ? "text-2xl" : "text-3xl",
              )}
            >
              {ev.title}
            </h1>
            <p className="mt-3 text-sm font-medium text-white">
              {formatEventDate(ev.startDate)}
            </p>
            {place && <p className="mt-0.5 text-sm text-white/75">{place}</p>}
          </div>
        </div>

        {/* Perforation: real cut-outs + dashed line */}
        <div className="relative h-6 bg-surface">
          <span
            aria-hidden
            className="absolute -left-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-paper"
          />
          <span
            aria-hidden
            className="absolute -right-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-paper"
          />
          <div
            aria-hidden
            className="absolute left-5 right-5 top-1/2 border-t-2 border-dashed border-border-warm"
          />
        </div>

        {/* Stub: QR + details */}
        <div className="flex flex-col items-center px-6 pb-6 pt-3">
          <div className="relative">
            {ticket.qrCodeUrl ? (
              <img
                src={ticket.qrCodeUrl}
                alt="Ticket QR code"
                width={220}
                height={220}
                className={cn(
                  "h-[220px] w-[220px] rounded-2xl border border-border-warm bg-white object-contain p-3",
                  isCheckedIn && "opacity-30",
                )}
              />
            ) : (
              <div className="flex h-[220px] w-[220px] items-center justify-center rounded-2xl bg-muted text-xs text-muted-ink">
                QR unavailable
              </div>
            )}
            {isCheckedIn && (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="-rotate-12 rounded-md border-4 border-sage px-4 py-1 font-display text-3xl font-bold text-sage">
                  USED
                </span>
              </div>
            )}
          </div>

          <p className="mt-3 break-all text-center font-mono text-[11px] text-muted-ink">
            {ticket.ticketCode}
          </p>

          <div className="mt-5 grid w-full grid-cols-2 gap-4 border-t border-border-warm pt-4">
            <Info label="Attendee" value={buyer?.fullName ?? "-"} />
            <Info
              label="Status"
              value={statusLabel}
              valueClass={isCheckedIn ? "text-muted-ink" : "text-sage"}
            />
            <div className="col-span-2">
              <Info label="Ticket type" value={typeLabel} />
            </div>
          </div>

          <p className="mt-5 text-xs text-muted-ink">safwahtickets.com</p>
        </div>

        {/* Bottom edge accent */}
        <div className="h-1.5 w-full bg-gradient-to-r from-brand-purple via-sage to-brand-purple" />
      </div>
    </div>
  );
}

function Info({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-ink">{label}</p>
      <p className={cn("mt-0.5 truncate text-sm font-semibold text-ink", valueClass)}>
        {value}
      </p>
    </div>
  );
}
