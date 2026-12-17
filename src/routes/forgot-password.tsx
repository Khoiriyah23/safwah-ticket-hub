import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({ meta: [{ title: "Forgot Password · Safwah" }] }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit() {
    if (!email.trim()) return;
    setSending(true);
    try {
      await apiFetch("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: email.trim() }),
      });
      setSent(true);
    } catch {
      // Backend always returns success regardless of whether the email
      // matched, so a genuine error here is rare — show the same
      // confirmation to avoid leaking anything either way.
      setSent(true);
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-16 text-center">
        <MailCheck className="h-10 w-10 text-sage" />
        <p className="font-display text-xl text-ink">Check your inbox</p>
        <p className="text-sm text-muted-ink">
          If an account exists for {email}, a reset link is on its way.
        </p>
        <Link to="/login" className="mt-4 text-sm text-ink underline hover:no-underline">
          Back to login
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-sm py-16">
      <h1 className="font-display text-2xl text-ink">Forgot Password</h1>
      <p className="mt-1 text-sm text-muted-ink">
        Enter your email and we'll send you a link to reset your password.
      </p>
      <div className="mt-6 flex flex-col gap-4">
        <div>
          <Label>Email</Label>
          <Input
            className="mt-1"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
          />
        </div>
        <Button onClick={handleSubmit} disabled={sending} className="gap-2">
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Send Reset Link
        </Button>
      </div>
    </div>
  );
}
