import { useEffect, useState } from "react";

// The build ID baked into this copy of the app (see vite.config.ts).
// Undefined in local dev, which disables the check.
const CURRENT_VERSION = import.meta.env.VITE_APP_VERSION as string | undefined;

const CHECK_EVERY_MS = 5 * 60 * 1000;

async function fetchLatestVersion(): Promise<string | null> {
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { version?: string };
    return data.version ?? null;
  } catch {
    // Offline, or the file isn't there (the SPA fallback returns HTML) — stay quiet.
    return null;
  }
}

export function UpdateBanner() {
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    if (!CURRENT_VERSION) return;
    let stopped = false;

    async function check() {
      const latest = await fetchLatestVersion();
      if (!stopped && latest && latest !== CURRENT_VERSION) setUpdateReady(true);
    }

    check();
    const interval = setInterval(check, CHECK_EVERY_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      stopped = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if (!updateReady) return null;

  return (
    <div className="flex items-center justify-between gap-4 border-b border-brand-purple/20 bg-brand-purple/10 px-4 py-3 text-sm text-brand-purple">
      <span>A new version of Safwah is available.</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="shrink-0 font-medium underline hover:no-underline"
      >
        Refresh now
      </button>
    </div>
  );
}
