// export const API_BASE = "https://server.safwahtickets.com";
export const API_BASE = import.meta.env.VITE_API_BASE;

const TOKEN_KEY = "safwah_token";

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token =
    typeof window !== "undefined" ? window.localStorage.getItem(TOKEN_KEY) : null;
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(isFormData ? {} : { "Content-Type":"application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
  });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // no body
  }
  if (!res.ok) {
    const err = (data && typeof data === "object" ? { ...(data as object) } : { message: res.statusText }) as {
      status?: number;
      message?: string;
    };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

// For endpoints that return a file (Content-Disposition: attachment)
// instead of JSON — apiFetch can't be reused since it always calls
// .json() on the response body.
export async function apiDownload(path: string, fallbackFilename: string): Promise<void> {
  const token =
    typeof window !== "undefined" ? window.localStorage.getItem(TOKEN_KEY) : null;
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) {
    let message = res.statusText;
    try {
      const data = (await res.json()) as { message?: string };
      if (data?.message) message = data.message;
    } catch {
      // no JSON body
    }
    const err = { status: res.status, message } as { status?: number; message?: string };
    throw err;
  }
  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename="?([^"]+)"?/);
  const filename = match?.[1] ?? fallbackFilename;

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

// ============ Event types ============

// For endpoints that return a document rather than JSON. The wedding preview
// returns a whole HTML page, which apiFetch would try to parse as JSON.
export async function apiText(path: string, options: RequestInit = {}): Promise<string> {
  const token =
    typeof window !== "undefined" ? window.localStorage.getItem(TOKEN_KEY) : null;
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
  });

  if (!res.ok) {
    // An error from this route is still JSON, even though success is not.
    let message = res.statusText;
    try {
      const data = (await res.json()) as { message?: string };
      if (data?.message) message = data.message;
    } catch {
      // no JSON body
    }
    throw { status: res.status, message } as { status?: number; message?: string };
  }

  return res.text();
}

export type EventVenue = {
  name?: string;
  address?: string;
  directions?: string;  city?: string;
  state?: string;
  country?: string;
  lat?: number;
  lng?: number;
};

export type EventInvitation = {
  // The organizer's own cap. null or absent means fall back to granted capacity.
  attendeeLimit?: number | null;
  totalCapacity?: number;
  claimedCount?: number;
  availableSlots?: number;
  bufferCapacity?: number;
};

export type ApplicationQuestion = {
  id: string;
  label: string;
  type: "text" | "textarea" | "select" | "multiselect" | "number";
  required: boolean;
  options?: string[];
};

export type ApiEventApplication = {
  _id: string;
  status: "pending" | "approved" | "rejected";
  answers: { questionId: string; value: string }[];
  applicant?: { _id: string; fullName?: string; email?: string };
  createdAt?: string;
  reviewedAt?: string;
};

export type ApiEvent = {
  _id: string;
  id?: string;
  slug?: string;
  title: string;
  description?: string;
  category?: string;
  coverImage?: string | null;
  sponsors?: EventSponsor[];
  startDate?: string;
  endDate?: string;
  eventType: "paid" | "invitation";
  applicationRequired?: boolean;
  applicationForm?: { questions: ApplicationQuestion[] };
  checkoutFields?: ApplicationQuestion[];
  venue?: EventVenue;
  invitation?: EventInvitation;
  organizer?: string | { _id: string; fullName?: string; name?: string };
  organizerProfile?:
    | string
    | { businessName?: string; name?: string; displayName?: string };
  platformFeePerTicket?: number;
    tiers?: ApiTier[];
  registrationClosed?: boolean;
  registrationStartDate?: string | null;
  registrationEndDate?: string | null;
  checkInMode?: "single" | "multi-day";
  checkInsPerDay?: number;
  bulkTicketing?: boolean;
  merchEnabled?: boolean;
  merchFulfillmentMode?: "pickup" | "ship" | "both";
  lowestPrice?: number; // kobo
  isOnline?: boolean;
  onlineLink?: string | null;
  stats?: {
    totalTicketsSold?: number;
    totalRevenue?: number;
    totalPlatformFees?: number;
  };
};

export type ApiMerchItem = {
  _id: string;
  name: string;
  description?: string;
  images: string[];
  price: number; // kobo
  variants: { label: string; stock: number; size?: string; color?: string }[];
  colors?: { name: string; hex: string }[];
  stock: number;
  isActive: boolean;
  events: string[];
};

export async function fetchMerchItems(): Promise<ApiMerchItem[]> {
  const res = await apiFetch<{ items: ApiMerchItem[] }>("/api/merch");
  return res.items;
}

export async function createMerchItem(
  payload: Partial<ApiMerchItem>
): Promise<ApiMerchItem> {
  const res = await apiFetch<{ item: ApiMerchItem }>("/api/merch", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.item;
}

export async function updateMerchItem(
  itemId: string,
  payload: Partial<ApiMerchItem>
): Promise<ApiMerchItem> {
  const res = await apiFetch<{ item: ApiMerchItem }>(`/api/merch/${itemId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.item;
}

export async function deleteMerchItem(itemId: string): Promise<void> {
  await apiFetch(`/api/merch/${itemId}`, { method: "DELETE" });
}

export type ApiTier = {
  _id: string;
  id?: string;
  name: string;
  description?: string;
  price: number; // kobo
  isFree?: boolean;
  totalQuantity?: number;
  soldCount?: number;
  heldCount?: number;
  availableCount?: number;
  isSoldOut?: boolean;
  maxPerOrder?: number;
  minPerOrder?: number;
  perks?: string[];
  salesStartDate?: string;
  salesEndDate?: string;
  groupDiscounts?: { groupSize: number; discountPerPerson: number }[];
};

export type ListEventsResponse = {
  success: boolean;
  count: number;
  total: number;
  page: number;
  totalPages: number;
  events: ApiEvent[];
};

export type EventDetailResponse = {
  success: boolean;
  event: ApiEvent;
  tiers: ApiTier[];
};

// ============ Ticket types ============

export type TicketEventSnapshot = {
  title: string;
  startDate?: string;
  endDate?: string;
  venueName?: string;
  venueAddress?: string;
  city?: string;
  coverImage?: string | null;
};

export type EventSponsor = {
  name: string;
  logoUrl: string;
  link?: string | null;
  label: string;
  showName?: boolean;
};

export type TicketTierSnapshot = {
  name: string;
  price: number; // kobo
  perks?: string[];
  groupSize?: number; // 1 for a normal ticket; more for a bundle (Group of N)
};

export type TicketBuyerSnapshot = {
  fullName?: string;
  email?: string;
};

export type ApiTicket = {
  _id: string;
  ticketCode: string;
  ticketType: "paid" | "invitation";
  status: "active" | "used" | "cancelled" | string;
  isCheckedIn?: boolean;
  qrCodeUrl?: string;
  eventSnapshot: TicketEventSnapshot;
  tierSnapshot: TicketTierSnapshot;
  buyerSnapshot?: TicketBuyerSnapshot;
  event: string;
  createdAt?: string;
};

export type MyTicketsResponse = {
  success: boolean;
  count: number;
  tickets: ApiTicket[];
};

export type TicketDetailResponse = {
  success: boolean;
  ticket: ApiTicket;
};

// ============ Helpers ============

export const koboToNaira = (kobo: number) => Math.round(kobo / 100);
export const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;

export function formatEventDate(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const day = d
    .toLocaleDateString("en-US", { weekday: "short" })
    .toUpperCase();
  const date = d.getDate().toString().padStart(2, "0");
  const month = d
    .toLocaleDateString("en-US", { month: "short" })
    .toUpperCase();
  const year = d.getFullYear();
  const time = d
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true })
    .toUpperCase();
  return `${day} · ${date} ${month} ${year} · ${time}`;
}

// ============ Organizer types ============

export type OrganizerEventStats = {
  totalTicketsSold?: number;
  totalRevenue?: number;
  totalPlatformFees?: number;
};

export type OrganizerEvent = {
  _id: string;
  slug?: string;
  title: string;
  eventType: "paid" | "invitation";
  status: "published" | "draft" | string;
  startDate?: string;
  endDate?: string;
  category?: string;
  venue?: EventVenue;
  stats?: OrganizerEventStats;
  coverImage?: string | null;
  sponsors?: EventSponsor[];
  invitation?: EventInvitation;
  applicationRequired?: boolean;
  registrationClosed?: boolean;
  registrationStartDate?: string | null;
  registrationEndDate?: string | null;
  checkInMode?: "single" | "multi-day";
  merchEnabled?: boolean;
  bulkTicketing?: boolean;
  isOnline?: boolean;
};

export type OrganizerEventsResponse = {
  success: boolean;
  count: number;
  events: OrganizerEvent[];
};

export type EventAnalytics = {
  event: {
    id: string;
    title: string;
    eventType: "paid" | "invitation";
    status: string;
    startDate?: string;
  };
  summary: {
    totalIssued: number;
    checkedInCount: number;
    activeCount: number;
    cancelledCount: number;
    checkInRate: number;
  };
  revenueStats: {
    totalTicketsSold: number;
    totalRevenue: number;
    totalPlatformFees: number;
  };
  byTier: Record<
    string,
    { issued: number; checkedIn: number; revenueKobo: number }
  >;
};

export type Attendee = {
  _id: string;
  ticketCode: string;
  status: string;
  isCheckedIn?: boolean;
  checkedInAt?: string | null;
  tierSnapshot: { name: string; price: number };
  buyerSnapshot: { fullName?: string; email?: string };
  createdAt?: string;
  checkoutAnswers?: { questionId: string; label: string; value: string }[];
};

export type AttendeesResponse = {
  success?: boolean;
  count: number;
  total: number;
  totalPages?: number;
  attendees: Attendee[];
};

