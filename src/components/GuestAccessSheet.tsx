import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Loader2, MailCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmailCodeStep } from "@/components/EmailCodeStep";
import { apiFetch } from "@/lib/api";
import { useAuth, type User } from "@/lib/auth";

type GuestResp = {
  success: boolean;
  message?: string;
  token?: string;
  user?: User;
  requiresCode?: boolean;
  requiresLogin?: boolean;
};

// Common typos that would silently send a ticket to nowhere.
const DOMAIN_TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.con": "gmail.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "hotmial.com": "hotmail.com",
};

type Props = {
  open: boolean;
  purpose: "buy" | "claim" | "verify";
  title?: string;
  redirectPath: string;
  onClose: () => void;
  // Called once a session exists (token already saved), so the caller can
  // carry on with the checkout or claim the visitor was trying to do.
  onReady: () => void;
};

export function GuestAccessSheet({ open, purpose, title, redirectPath, onClose, onReady }: Props) {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkSent, setLinkSent] = useState(false);
  const [codeStep, setCodeStep] = useState(purpose === "verify");
  const [loginEmail, setLoginEmail] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);

  if (!open) return null;

  const [local, domain] = email.trim().toLowerCase().split("@");
  const suggestion = domain && DOMAIN_TYPOS[domain] ? `${local}@${DOMAIN_TYPOS[domain]}` : null;

  const submit = async () => {
    const trimmed = email.trim();
    if (!trimmed) {
      setError("Enter your email address");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // So the emailed link can bring them back to this page afterwards
      try {
        window.localStorage.setItem("safwah_return_to", redirectPath);
      } catch {
        /* ignore */
      }
      const res = await apiFetch<GuestResp>("/api/auth/guest", {
        method: "POST",
        body: JSON.stringify({
          email: trimmed,
          fullName: fullName.trim() || undefined,
          // No verify link from here: tickets are emailed anyway, and email
          // confirmation happens later through the 6-digit code.
          sendLink: false,
        }),
      });
      if (res.token && res.user) {
        login(res.token, res.user);
        if (purpose === "buy") {
          setCodeStep(true);
          return;
        }
        onReady();
        return;
      }
      // Existing account: no session without proof of the mailbox, so the
      // server emailed a 6-digit code to type in right here.
      if (res.requiresCode) {
        setLoginEmail(trimmed);
        setCodeStep(true);
        return;
      }
      if (res.requiresLogin) {
        setNeedsLogin(true);
        return;
      }
      setLinkSent(true);
    } catch (err) {
      setError((err as { message?: string })?.message ?? "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-2xl border border-border-warm bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 text-muted-ink hover:text-ink"
        >
          <X className="h-5 w-5" />
        </button>

        {codeStep ? (
          <EmailCodeStep onVerified={onReady} email={loginEmail ?? undefined} />
        ) : needsLogin ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <h3 className="font-display text-2xl text-ink">Log in to continue</h3>
            <p className="text-sm text-muted-ink">
              This email belongs to an account that signs in with a password.
            </p>
            <Link to="/login" search={{ redirect: redirectPath } as never} className="w-full">
              <Button className="h-12 w-full text-base">Log in</Button>
            </Link>
          </div>
        ) : linkSent ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <MailCheck className="h-10 w-10 text-sage" />
            <h3 className="font-display text-2xl text-ink">Check your email</h3>
            <p className="text-sm text-muted-ink">
              You already have an account with {email.trim()}. We sent you a link, open it to
              continue.
            </p>
            <Button variant="outline" className="mt-2 w-full" onClick={onClose}>
              Close
            </Button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <h3 className="font-display text-2xl text-ink">
              {title ??
                (purpose === "buy"
                  ? "Where should we send your ticket?"
                  : "Where should we send your RSVP?")}
            </h3>
            <p className="mt-2 text-sm text-muted-ink">
              Just your email. No password needed, we'll set up your account for you.
            </p>

            <Input
              type="email"
              inputMode="email"
              autoComplete="email"
              autoFocus
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-5"
            />
            {suggestion && (
              <button
                type="button"
                onClick={() => setEmail(suggestion)}
                className="mt-2 text-xs text-brand-purple hover:underline"
              >
                Did you mean {suggestion}?
              </button>
            )}

            <Input
              type="text"
              autoComplete="name"
              placeholder="Your name (optional)"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-3"
            />

            {error && (
              <p className="mt-3 rounded-lg border border-ember/40 bg-ember/5 px-3 py-2 text-center text-xs text-ember">
                {error}
              </p>
            )}

            <Button type="submit" disabled={busy} className="mt-5 h-12 w-full text-base">
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  One moment
                </>
              ) : (
                "Continue"
              )}
            </Button>

            <p className="mt-4 text-center text-xs text-muted-ink">
              Already have an account?{" "}
              <Link
                to="/login"
                search={{ redirect: redirectPath } as never}
                className="font-semibold text-brand-purple hover:underline"
              >
                Log in
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
