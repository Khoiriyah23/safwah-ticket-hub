import { useState } from "react";
import { RegistrationDatesDialog } from "@/components/RegistrationDatesDialog";
import { Link } from "@tanstack/react-router";
import {
  BarChart3,
  CalendarCheck,
  CalendarClock,
  ClipboardList,
  EyeOff,
  Megaphone,
  MoreHorizontal,
  Pencil,
  ShoppingBag,
  Sparkles,
  Ticket,
  Trash2,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { OrganizerEvent } from "@/lib/api";

type DestinationPath =
  | "/organizer/events/$id/analytics"
  | "/organizer/events/$id/attendees"
  | "/organizer/events/$id/merch-orders"
  | "/organizer/events/$id/applications"
  | "/organizer/events/$id/attendance"
  | "/organizer/events/$id/bulk-tickets"
  | "/organizer/events/$id/live"
  | "/organizer/events/$id/sponsors";

type Destination = {
  key: string;
  label: string;
  to: DestinationPath;
  icon: LucideIcon;
  badge?: number;
};

// The strip never wraps: it shows up to this many destinations in one even
// row, and anything beyond that moves into the "more" menu.
const MAX_STRIP = 5;
// On phones only the first 4 fit in one row; the 5th moves into the menu there.
const MOBILE_STRIP = 4;
// Full class names so Tailwind can see them at build time.
const COLS: Record<number, string> = {
  1: "sm:grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-4",
  5: "sm:grid-cols-5",
};
const MOBILE_COLS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
};

const quickActionClass =
  "group relative flex flex-col items-center gap-1.5 rounded-xl border border-transparent px-1 py-2.5 transition-colors hover:border-[var(--hairline)] hover:bg-purple-050/60 hover:text-brand-purple";
const quickActionLabelClass =
  "text-[11px] font-medium leading-none text-charcoal transition-colors group-hover:text-brand-purple";

interface EventCardActionsProps {
  event: OrganizerEvent;
  sold: number;
  canPublishFree: boolean;
  freeNote: string | null;
  merchPending: number;
  onPublish: (id: string) => void;
  onUnpublish: (id: string) => void;
  onToggleRegistration: (id: string, closed: boolean) => void;
  onSaveRegistrationWindow?: (
    id: string,
    start: string | null,
    end: string | null,
  ) => Promise<boolean>;
  onDelete: (id: string) => void;
}

export function EventCardActions({
  event,
  sold,
  canPublishFree,
  freeNote,
  merchPending,
  onPublish,
  onUnpublish,
  onToggleRegistration,
  onSaveRegistrationWindow,
  onDelete,
}: EventCardActionsProps) {
  const isPaid = event.eventType === "paid";
  const [datesOpen, setDatesOpen] = useState(false);
  const isPublished = event.status === "published";
  const hasCapacity = (event.invitation?.totalCapacity ?? 0) > 0;
  const hasEnded = !!event.endDate && new Date(event.endDate) < new Date();
  const regLabels = event.applicationRequired
    ? { close: "Close applications", open: "Reopen applications" }
    : isPaid
      ? { close: "Pause ticket sales", open: "Resume ticket sales" }
      : { close: "Stop RSVPs", open: "Reopen RSVPs" };

  // Ordered by how often organizers need them. Event-specific ones come
  // before Sponsors, which is the first to move into the menu when space runs out.
  const destinations: Destination[] = [];
  destinations.push({
    key: "analytics",
    label: "Analytics",
    to: "/organizer/events/$id/analytics",
    icon: BarChart3,
  });
  destinations.push({
    key: "attendees",
    label: "Attendees",
    to: "/organizer/events/$id/attendees",
    icon: Users,
  });
  if (event.merchEnabled) {
    destinations.push({
      key: "orders",
      label: "Orders",
      to: "/organizer/events/$id/merch-orders",
      icon: ShoppingBag,
      badge: merchPending,
    });
  }
  if (event.applicationRequired) {
    destinations.push({
      key: "applications",
      label: "Applications",
      to: "/organizer/events/$id/applications",
      icon: ClipboardList,
    });
  }
  if (event.checkInMode === "multi-day") {
    destinations.push({
      key: "attendance",
      label: "Attendance",
      to: "/organizer/events/$id/attendance",
      icon: CalendarCheck,
    });
  }
  if (event.bulkTicketing) {
    destinations.push({
      key: "bulk",
      label: "Bulk Tickets",
      to: "/organizer/events/$id/bulk-tickets",
      icon: Ticket,
    });
  }
  if (event.isOnline) {
    destinations.push({
      key: "live",
      label: "Live Roster",
      to: "/organizer/events/$id/live",
      icon: Video,
    });
  }
  destinations.push({
    key: "sponsors",
    label: "Sponsors",
    to: "/organizer/events/$id/sponsors",
    icon: Megaphone,
  });

  const strip = destinations.slice(0, MAX_STRIP);
  const overflow = destinations.slice(MAX_STRIP);
  const colsClass = cn(MOBILE_COLS[Math.min(strip.length, MOBILE_STRIP)], COLS[strip.length]);
  const hasMobileOverflow = strip.length > MOBILE_STRIP;

  // One primary action per card, decided by the event's state.
  let primary: React.ReactNode;
  if (isPublished && hasEnded) {
    primary = (
      <div className="flex flex-1 items-center justify-center rounded-md border border-[var(--hairline)] px-3 py-1.5 text-sm font-medium text-muted-foreground">
        Event ended
      </div>
    );
  } else if (isPublished) {
    primary = (
      <Button
        variant="outline"
        size="sm"
        className={cn(
          "flex-1",
          event.registrationClosed
            ? "border-sage/40 text-sage hover:bg-sage/5"
            : "border-[var(--hairline-strong)] text-charcoal hover:border-brand-purple hover:text-brand-purple",
        )}
        onClick={() => onToggleRegistration(event._id, !event.registrationClosed)}
      >
        {event.registrationClosed ? regLabels.open : regLabels.close}
      </Button>
    );
  } else if (isPaid || hasCapacity || canPublishFree) {
    primary = (
      <Button variant="sage" size="sm" className="flex-1" onClick={() => onPublish(event._id)}>
        {canPublishFree ? "Publish (free)" : "Publish"}
      </Button>
    );
  } else {
    primary = (
      <Button asChild size="sm" className="flex-1">
        <Link to="/organizer/events/$id/package" params={{ id: event._id }}>
          Buy Guest Package
        </Link>
      </Button>
    );
  }

  return (
    <>
      <div className={cn("mt-4 grid gap-1 border-t border-border-warm pt-3", colsClass)}>
        {strip.map((d, i) => (
          <Link
            key={d.key}
            to={d.to}
            params={{ id: event._id }}
            className={cn(quickActionClass, i >= MOBILE_STRIP && "hidden sm:flex")}
          >
            <d.icon
              className="h-4 w-4 text-muted-ink transition-colors group-hover:text-brand-purple"
              strokeWidth={1.75}
            />
            <span className={cn(quickActionLabelClass, "w-full truncate text-center")}>
              {d.label}
            </span>
            {!!d.badge && d.badge > 0 && (
              <span className="absolute right-1.5 top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-brand-purple px-1 text-[10px] font-semibold text-white">
                {d.badge}
              </span>
            )}
          </Link>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-2 border-t border-border-warm pt-3">
        {primary}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="More actions"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--hairline-strong)] text-charcoal transition-colors hover:border-brand-purple hover:bg-purple-050 hover:text-brand-purple"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {strip.slice(MOBILE_STRIP).map((d) => (
              <DropdownMenuItem key={d.key} asChild className="sm:hidden">
                <Link to={d.to} params={{ id: event._id }} className="gap-2">
                  <d.icon className="h-4 w-4" /> {d.label}
                </Link>
              </DropdownMenuItem>
            ))}
            {overflow.map((d) => (
              <DropdownMenuItem key={d.key} asChild>
                <Link to={d.to} params={{ id: event._id }} className="gap-2">
                  <d.icon className="h-4 w-4" /> {d.label}
                </Link>
              </DropdownMenuItem>
            ))}
            {(overflow.length > 0 || hasMobileOverflow) && (
              <DropdownMenuSeparator className={overflow.length > 0 ? undefined : "sm:hidden"} />
            )}

            {sold === 0 ? (
              <DropdownMenuItem asChild>
                <Link to="/organizer/events/$id/edit" params={{ id: event._id }} className="gap-2">
                  <Pencil className="h-4 w-4" /> Edit event
                </Link>
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem disabled className="gap-2">
                <Pencil className="h-4 w-4" /> Edit (locked after first sale)
              </DropdownMenuItem>
            )}

            {isPublished && !isPaid && !hasEnded && onSaveRegistrationWindow && (
              <DropdownMenuItem onSelect={() => setDatesOpen(true)} className="gap-2">
                <CalendarClock className="h-4 w-4" /> Registration dates
              </DropdownMenuItem>
            )}

            {isPublished && (
              <DropdownMenuItem onClick={() => onUnpublish(event._id)} className="gap-2">
                <EyeOff className="h-4 w-4" /> Unpublish
              </DropdownMenuItem>
            )}

            {sold === 0 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => onDelete(event._id)}
                  className="gap-2 text-ember focus:bg-ember/5 focus:text-ember"
                >
                  <Trash2 className="h-4 w-4" /> Delete event
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {onSaveRegistrationWindow && (
        <RegistrationDatesDialog
          open={datesOpen}
          onOpenChange={setDatesOpen}
          event={event}
          onSave={onSaveRegistrationWindow}
        />
      )}

      {freeNote && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-sage">
          <Sparkles className="h-3.5 w-3.5 shrink-0" /> {freeNote}
        </p>
      )}
    </>
  );
}
