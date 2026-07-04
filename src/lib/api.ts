export const API_BASE = "https://safwah-ticketing-be-production.up.railway.app";

const TOKEN_KEY = "safwah_token";

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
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

// ============ Event types ============

export type EventVenue = {
  name?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
};

export type EventInvitation = {
  totalCapacity?: number;
  claimedCount?: number;
  availableSlots?: number;
  bufferCapacity?: number;
};

export type ApiEvent = {
  _id: string;
  id?: string;
  title: string;
  description?: string;
  category?: string;
  coverImage?: string | null;
  startDate?: string;
  endDate?: string;
  eventType: "paid" | "invitation";
  venue?: EventVenue;
  invitation?: EventInvitation;
  organizer?: string | { _id: string; fullName?: string; name?: string };
  organizerProfile?:
    | string
    | { businessName?: string; name?: string; displayName?: string };
  platformFeePerTicket?: number;
  tiers?: ApiTier[];
  lowestPrice?: number; // kobo
};

export type ApiTier = {
  _id: string;
  id?: string;
  name: string;
  description?: string;
  price: number; // kobo
  isFree?: boolean;
  totalQuantity?: number;
  availableCount?: number;
  isSoldOut?: boolean;
  maxPerOrder?: number;
  minPerOrder?: number;
  perks?: string[];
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
