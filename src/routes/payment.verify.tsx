import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch, formatEventDate } from "@/lib/api";
import { JoinGroupButton } from "@/components/JoinGroupButton";
import { useAuth } from "@/lib/auth";
import { RequireAuth } from "@/components/RequireAuth";

type TicketItem = {
  _id?: string;
  ticketCode?: string;
  paystackReference?: string;
  reference?: string;
  // The API returns `order` as the raw ObjectId string (unpopulated)
  order?: string | { paystackReference?: string; reference?: string; _id?: string } | null;
  event?: string | { title?: string; startDate?: string };
  eventSnapshot?: { title?: string; startDate?: string };
};

type MyTicketsResp = {
  success?: boolean;
  tickets?: TicketItem[];
  data?: TicketItem[];
};

type MerchOrderItem = {
  itemName: string;
  variantLabel?: string;
  quantity: number;
};

type MerchOrderResp = {
  success: boolean;
  status: string;
  order?: {
    _id: string;
    items: MerchOrderItem[];
    totalAmount: number;
    fulfillmentMode: "pickup" | "ship";
  };
};

export const Route = createFileRoute("/payment/verify")({
  validateSearch: (search: Record<string, unknown>) => ({
    reference: (search.reference as string | undefined) ?? undefined,
    trxref: (search.trxref as string | undefined) ?? undefined,
    status: (search.status as string | undefined) ?? undefined,
  }),
  head: () => ({ meta: [{ title: "Verifying Payment · Safwah" }] }),
  component: () => (
    <RequireAuth>
      <PaymentVerify />
    </RequireAuth>
  ),
});

type State =
  | { kind: "verifying" }
  | { kind: "processing"; attempt: number }
  | { kind: "success"; tickets: TicketItem[] }
  | { kind: "merchSuccess"; order: NonNullable<MerchOrderResp["order"]> }
  | { kind: "pending" }
  | { kind: "cancelled" }
  // Money taken, no ticket issued. Terminal, and deliberately given no
  // retry — paying again would take a second payment for the same thing.
  | { kind: "refundDue"; message?: string };

function PaymentVerify() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const [state, setState] = useState<State>({ kind: "verifying" });
  const cancelledRef = useRef(false);

  const urlRef = search.reference ?? search.trxref;
  let storedRef: string | null = null;
  let storedOrderId: string | null = null;
  try {
    storedRef =
      typeof window !== "undefined"
        ? window.localStorage.getItem("safwah_pending_reference")
        : null;
    storedOrderId =
      typeof window !== "undefined" ? window.localStorage.getItem("safwah_pending_order_id") : null;
  } catch {
    storedRef = null;
    storedOrderId = null;
  }
  const reference = urlRef ?? storedRef ?? "";
  const orderId = storedOrderId ?? "";

  useEffect(() => {
    cancelledRef.current = false;

    if (search.status === "cancelled" || search.status === "failed") {
      setState({ kind: "cancelled" });
      return;
    }
    if (!isAuthenticated) return;
    if (!reference && !orderId) {
      setState({ kind: "cancelled" });
      return;
    }

    const maxAttempts = 5;
    // Tickets from /api/tickets/my-tickets carry no Paystack reference and
    // their `order` field is the raw order id, so match on either the
    // reference (if the API ever populates it) or the pending order id.
    const matchesPending = (t: TicketItem) => {
      const order = typeof t.order === "object" ? t.order : undefined;
      const r = t.paystackReference ?? t.reference ?? order?.paystackReference ?? order?.reference;
      if (r && r === reference) return true;
      const tOrderId = typeof t.order === "string" ? t.order : order?._id;
      return !!orderId && tOrderId === orderId;
    };

       const isPackageRef = reference.startsWith("safwah_pkg_");
    const isMerchRef = reference.startsWith("safwah_merch_");

    const run = async (attempt: number) => {
      try {
        if (isMerchRef) {
          const resp = await apiFetch<MerchOrderResp>(
            `/api/merch-orders/verify/${reference}`,
            { method: "POST" },
          );
          if (cancelledRef.current) return;
          if (resp.status === "paid" && resp.order) {
            try {
              window.localStorage.removeItem("safwah_pending_reference");
            } catch {
              /* ignore */
            }
            setState({ kind: "merchSuccess", order: resp.order });
            return;
          }
          if (["failed", "abandoned", "cancelled"].includes(resp.status)) {
            setState({ kind: "cancelled" });
            return;
          }
          // still pending — fall through to retry below
        } else if (reference && !isPackageRef) {
          // Fast path — verify directly with Paystack right now instead of
          // waiting for the webhook to arrive.
          const resp = await apiFetch<{
            success: boolean;
            status: string;
            tickets: TicketItem[];
            message?: string;
          }>(`/api/orders/verify/${reference}`, { method: "POST" });
          if (cancelledRef.current) return;
          if (resp.status === "paid" && resp.tickets && resp.tickets.length > 0) {
            try {
              window.localStorage.removeItem("safwah_pending_reference");
              window.localStorage.removeItem("safwah_pending_order_id");
            } catch {
              /* ignore */
            }
            setState({ kind: "success", tickets: resp.tickets });
            return;
          }
          if (resp.status === "refund_due") {
            try {
              window.localStorage.removeItem("safwah_pending_reference");
              window.localStorage.removeItem("safwah_pending_order_id");
            } catch {
              /* ignore */
            }
            setState({ kind: "refundDue", message: resp.message });
            return;
          }
          if (["failed", "abandoned", "cancelled"].includes(resp.status)) {
            setState({ kind: "cancelled" });
            return;
          }
          // Still pending (e.g. bank transfer/USSD clearing) — fall through to retry below
        } else if (!isMerchRef) {
          // Invitation-package purchase or no reference at all — unchanged
          // original behavior, matching against my-tickets.
          const resp = await apiFetch<MyTicketsResp>("/api/tickets/my-tickets");
          const list = resp.tickets ?? resp.data ?? [];
          if (cancelledRef.current) return;
          const match = list.find(matchesPending);
          if (match) {
            const related = list.filter(matchesPending);
            try {
              window.localStorage.removeItem("safwah_pending_reference");
              window.localStorage.removeItem("safwah_pending_order_id");
            } catch {
              /* ignore */
            }
            setState({ kind: "success", tickets: related.length ? related : [match] });
            return;
          }
        }
        if (attempt >= maxAttempts) {
          setState({ kind: "pending" });
          return;
        }
        setState({ kind: "processing", attempt: attempt + 1 });
        setTimeout(() => {
          if (!cancelledRef.current) run(attempt + 1);
        }, 3000);
      } catch {
        if (attempt >= maxAttempts) {
          setState({ kind: "pending" });
          return;
        }
        setState({ kind: "processing", attempt: attempt + 1 });
        setTimeout(() => {
          if (!cancelledRef.current) run(attempt + 1);
        }, 3000);
      }
    };

    run(0);

    return () => {
      cancelledRef.current = true;
    };
  }, [reference, orderId, isAuthenticated, search.status]);

  if (state.kind === "verifying" || state.kind === "processing") {
    return (
      <Wrapper>
        <Loader2 className="h-14 w-14 animate-spin text-ink/60" strokeWidth={1.5} />
        <h1 className="mt-6 font-display text-3xl text-ink">
          {state.kind === "verifying"
            ? "Verifying your payment..."
            : "Payment received, generating your tickets..."}
        </h1>
        <p className="mt-2 text-sm text-muted-ink">This should only take a moment.</p>
      </Wrapper>
    );
  }

  if (state.kind === "pending") {
    return (
      <Wrapper>
        <CheckCircle2 className="h-14 w-14 text-sage" strokeWidth={1.5} />
        <h1 className="mt-6 font-display text-3xl text-ink">Payment received</h1>
        <p className="mt-2 max-w-md text-sm text-muted-ink">
          Your payment was received. Tickets will appear in My Tickets shortly.
        </p>
        <Link to="/my-tickets" className="mt-6">
          <Button className="h-12 px-6 text-base">View My Tickets</Button>
        </Link>
      </Wrapper>
    );
  }

  if (state.kind === "refundDue") {
    return (
      <Wrapper>
        <AlertCircle className="h-14 w-14 text-ember" strokeWidth={1.5} />
        <h1 className="mt-6 font-display text-3xl text-ink">Payment received</h1>
        <p className="mt-2 max-w-md text-sm text-muted-ink">
          {state.message ??
            "Your payment was received, but the ticket could not be issued. A refund is being arranged — our team has been notified."}
        </p>
        <p className="mt-4 max-w-md text-xs text-muted-ink">
          You do not need to pay again. If you have any questions, contact
          support and quote your payment reference.
        </p>
        <Button
          variant="outline"
          onClick={() => navigate({ to: "/events" })}
          className="mt-6 h-12 px-6 text-base"
        >
          Browse events
        </Button>
      </Wrapper>
    );
  }

  if (state.kind === "cancelled") {
    return (
      <Wrapper>
        <XCircle className="h-14 w-14 text-ember" strokeWidth={1.5} />
        <h1 className="mt-6 font-display text-3xl text-ink">Payment cancelled</h1>
        <p className="mt-2 max-w-md text-sm text-muted-ink">
          Your held tickets have been released. You can try again.
        </p>
        <Button onClick={() => navigate({ to: "/events" })} className="mt-6 h-12 px-6 text-base">
          Try Again
        </Button>
      </Wrapper>
    );
  }

  if (state.kind === "merchSuccess") {
    const { order } = state;
    return (
      <Wrapper>
        <CheckCircle2 className="h-16 w-16 text-sage" strokeWidth={1.5} />
        <h1 className="mt-6 font-display text-4xl text-ink">Order confirmed!</h1>
        <p className="mt-2 max-w-md text-sm text-muted-ink">
          {order.fulfillmentMode === "ship"
            ? "Your order is on its way — the organizer will ship it soon."
            : "Show this order at the event to pick up your items."}
        </p>
        <Link to="/my-orders" className="mt-3 text-sm font-medium text-brand-purple underline">
          Track this order in My Orders
        </Link>
        <div className="mt-6 w-full max-w-md rounded-xl border border-border-warm bg-surface px-5 py-4 text-left">
          {order.items.map((line, i) => (
            <p key={i} className="text-sm text-ink">
              {line.quantity}× {line.itemName}
              {line.variantLabel ? ` (${line.variantLabel})` : ""}
            </p>
          ))}
        </div>
        <Link to="/events" className="mt-6">
          <Button className="h-12 px-6 text-base">Browse More Events</Button>
        </Link>
      </Wrapper>
    );
  }

  // success — event details live in the ticket's eventSnapshot (the `event`
  // field itself is just the event id)
  const first = state.tickets[0];
  const firstEvent = typeof first?.event === "object" ? first.event : undefined;
  const eventTitle = first?.eventSnapshot?.title ?? firstEvent?.title ?? "Your event";
  const eventStartDate = first?.eventSnapshot?.startDate ?? firstEvent?.startDate;
  const eventDate = eventStartDate ? formatEventDate(eventStartDate) : "";
  const count = state.tickets.length;
  return (
    <Wrapper>
      <CheckCircle2 className="h-16 w-16 text-sage" strokeWidth={1.5} />
      <h1 className="mt-6 font-display text-4xl text-ink">You're in!</h1>
      <p className="mt-2 max-w-md text-sm text-muted-ink">
        Your {count === 1 ? "ticket is" : "tickets are"} ready below — no need to wait for email.
        We've also sent a copy to {user?.email ?? "your inbox"}.
      </p>
      <div className="mt-6 w-full max-w-md rounded-xl border border-border-warm bg-surface px-5 py-4 text-left">
        <p className="font-display text-lg text-ink">{eventTitle}</p>
        {eventDate && (
          <p className="mt-1 font-mono text-xs uppercase tracking-wider text-muted-ink">
            {eventDate}
          </p>
        )}
        <p className="mt-2 text-sm text-ink">
          {count} {count === 1 ? "ticket" : "tickets"} confirmed
        </p>
      </div>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Link to="/tickets/$ticketCode" params={{ ticketCode: first?.ticketCode ?? "" }}>
          <Button className="h-12 px-6 text-base">
            {count === 1 ? "View Ticket" : "View Tickets"}
          </Button>
        </Link>
        <JoinGroupButton ticketCode={first?.ticketCode ?? ""} />
        <Link to="/events">
          <Button variant="outline" className="h-12 px-6 text-base">
            Browse More Events
          </Button>
        </Link>
      </div>
    </Wrapper>
  );
}

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-6 py-16 text-center">
      {children}
    </div>
  );
}
