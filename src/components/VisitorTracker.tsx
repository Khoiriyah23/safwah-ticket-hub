import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";
import { apiFetch } from "@/lib/api";

const VISITOR_KEY = "sw_vid";

// Random anonymous id kept in this browser only. No account, IP or cookie.
function getVisitorId(): string | null {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12).padEnd(10, "0")}-${Math.random().toString(36).slice(2, 12).padEnd(10, "0")}`;
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

/** Sends one anonymous page-view ping per page per day. Renders nothing. */
export function VisitorTracker() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    const visitorId = getVisitorId();
    if (!visitorId) return;

    const day = new Date().toISOString().slice(0, 10);
    const seenKey = `sw_pv:${day}:${pathname}`;
    try {
      if (sessionStorage.getItem(seenKey)) return;
      sessionStorage.setItem(seenKey, "1");
    } catch {
      // storage blocked: the server still dedupes per visitor/page/day
    }

    apiFetch<unknown>("/api/analytics/track", {
      method: "POST",
      body: JSON.stringify({ visitorId, path: pathname }),
    }).catch(() => {});
  }, [pathname]);

  return null;
}
