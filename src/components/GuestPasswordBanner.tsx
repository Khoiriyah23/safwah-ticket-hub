import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";
import { useAuth, type User } from "@/lib/auth";

const DISMISS_KEY = "safwah_pw_banner_dismissed";

type CreatePasswordResp = { success: boolean; token?: string; user?: User };

// Shown to verified guest accounts (created at checkout/claim with just an
// email). They have no password yet, so this lets them add one in a single
// step and log back in later with email + password.
export function GuestPasswordBanner() {
  const { user, isAuthenticated, login } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(false), 5000);
    return () => clearTimeout(t);
  }, [saved]);

  if (saved) {
    return (
      <div className="border-b border-sage/30 bg-sage/10 px-4 py-3 text-sm text-ink">
        Password saved. You can now log in with your email and password.
      </div>
    );
  }

  if (!isAuthenticated || !user || !user.isGuest || !user.isVerified || dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<CreatePasswordResp>("/api/auth/create-password", {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      if (res.token && res.user) login(res.token, res.user);
      setPassword("");
      setSaved(true);
    } catch (err) {
      setError(
        (err as { message?: string })?.message ?? "Could not save your password. Try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border-b border-brand-purple/20 bg-brand-purple/5 px-4 py-3 text-sm text-ink">
      {!open ? (
        <div className="flex items-center justify-between gap-4">
          <span>Add a password so you can log back in to your tickets.</span>
          <span className="flex shrink-0 items-center gap-4">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="font-medium text-brand-purple underline hover:no-underline"
            >
              Add password
            </button>
            <button type="button" onClick={dismiss} className="text-muted-ink hover:text-ink">
              Not now
            </button>
          </span>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <Input
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-9 max-w-xs bg-white"
          />
          <Button type="submit" disabled={busy || password.length < 8} className="h-9">
            {busy ? "Saving" : "Save"}
          </Button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-muted-ink hover:text-ink"
          >
            Cancel
          </button>
          {error && <span className="text-xs text-ember">{error}</span>}
        </form>
      )}
    </div>
  );
}
