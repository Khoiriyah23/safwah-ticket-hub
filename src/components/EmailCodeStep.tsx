import { useEffect, useRef, useState } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";
import { useAuth, type User } from "@/lib/auth";

type VerifyResp = { success: boolean; token?: string; user?: User };

const RESEND_SECONDS = 60;

// Confirms the logged-in visitor's email with a 6-digit code, without
// leaving the page. Sends a code on mount, auto-submits at 6 digits, and on
// success stores the fresh session before calling onVerified.
export function EmailCodeStep({ onVerified }: { onVerified: () => void }) {
  const { user, login, refreshUser } = useAuth();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);
  const sentOnMount = useRef(false);

  const sendCode = async () => {
    setSendError(null);
    try {
      await apiFetch("/api/auth/send-code", { method: "POST" });
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      const e = err as { status?: number; message?: string };
      // 429 means a code went out moments ago, so keep waiting for that one
      if (e.status !== 429) setSendError(e.message ?? "Could not send the code. Try again.");
    }
  };

  useEffect(() => {
    if (sentOnMount.current) return;
    sentOnMount.current = true;
    void sendCode();
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const verify = async (value: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<VerifyResp>("/api/auth/verify-code", {
        method: "POST",
        body: JSON.stringify({ code: value }),
      });
      if (res.token && res.user) login(res.token, res.user);
      else await refreshUser();
      onVerified();
    } catch (err) {
      setError((err as { message?: string })?.message ?? "Could not verify the code. Try again.");
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  const onChange = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 6);
    setCode(digits);
    if (digits.length === 6 && !busy) void verify(digits);
  };

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <MailCheck className="h-10 w-10 text-sage" />
      <h3 className="font-display text-2xl text-ink">Enter your code</h3>
      <p className="text-sm text-muted-ink">
        We sent a 6-digit code to {user?.email ?? "your email"}.
      </p>

      <Input
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        maxLength={6}
        placeholder="000000"
        value={code}
        disabled={busy}
        onChange={(e) => onChange(e.target.value)}
        className="mt-2 h-14 text-center font-mono text-2xl tracking-[0.4em]"
      />

      {(error || sendError) && (
        <p className="w-full rounded-lg border border-ember/40 bg-ember/5 px-3 py-2 text-xs text-ember">
          {error ?? sendError}
        </p>
      )}

      <Button
        type="button"
        onClick={() => void verify(code)}
        disabled={busy || code.length !== 6}
        className="h-12 w-full text-base"
      >
        {busy ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Checking
          </>
        ) : (
          "Verify"
        )}
      </Button>

      <button
        type="button"
        onClick={() => void sendCode()}
        disabled={cooldown > 0 || busy}
        className="text-xs text-brand-purple hover:underline disabled:text-muted-ink disabled:no-underline"
      >
        {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
      </button>
    </div>
  );
}
