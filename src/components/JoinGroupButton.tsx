import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";

/**
 * "Join the group" button: the organizer's after-booking link (for example
 * a WhatsApp group). The link is only released by the server to the person
 * who holds the ticket, so nothing shows for anyone else or when the
 * organizer set no link.
 */
export function JoinGroupButton({ ticketCode }: { ticketCode: string }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!ticketCode) return;
    let cancelled = false;
    apiFetch<{ url: string | null }>(
      `/api/event-extras/by-ticket/${encodeURIComponent(ticketCode)}/join-link`,
    )
      .then((res) => {
        if (!cancelled && res.url) setUrl(res.url);
      })
      .catch(() => {
        // no link, or not the ticket holder: show nothing
      });
    return () => {
      cancelled = true;
    };
  }, [ticketCode]);

  if (!url || !/^https:\/\//i.test(url)) return null;

  return (
    <div className="mt-3 text-center">
      <Button asChild variant="outline" className="w-full sm:w-auto">
        <a href={url} target="_blank" rel="noopener noreferrer">
          Join the group
        </a>
      </Button>
      <p className="mt-1 text-xs text-muted-ink">A link from the event organizer</p>
    </div>
  );
}
