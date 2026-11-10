import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Loader2, CheckCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";
import { useAuth, type User } from "@/lib/auth";

export const Route = createFileRoute("/set-password")({
  head: () => ({ meta: [{ title: "Set Your Password · Safwah" }] }),
  component: SetPasswordPage,
});

function SetPasswordPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const search = new URLSearchParams(window.location.search);
  const token = search.get("token") ?? "";
  const eventId = search.get("eventId") ?? "";
  const isReset = search.get("mode") === "reset";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  function destinationFor(user: User): string {
    if (eventId) return `/organizer/scan/${eventId}`;
    if (user.role === "organizer") return "/organizer";
    return "/my-tickets";
  }

  async function handleSubmit() {
    if (!token) {
      toast.error("This link is missing its token — please use the link from your email.");
      return;
    }
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Passwords don't match.");
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>("/api/auth/set-password", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      login(res.token, res.user);
      setDone(true);
      toast.success(isReset ? "Password reset!" : "Password set!");
      const destination = destinationFor(res.user);
      redirectTimerRef.current = setTimeout(
        () => navigate({ to: destination as never }),
        1500
      );
    } catch (err) {
      toast.error(
        (err as { message?: string })?.message ?? "This link is invalid or has expired."
      );
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-16 text-center">
        <CheckCircle className="h-10 w-10 text-sage" />
        <p className="font-display text-xl text-ink">
          {isReset ? "Password reset" : "Password set"}
        </p>
        <p className="text-sm text-muted-ink">
          {eventId ? "Taking you to the scan page…" : "Taking you to your dashboard…"}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-sm py-16">
      <h1 className="font-display text-2xl text-ink">
        {isReset ? "Reset Your Password" : "Set Your Password"}
      </h1>
      <p className="mt-1 text-sm text-muted-ink">
        {isReset
          ? "Choose a new password for your account."
          : "Choose a password to activate your scanner account."}
      </p>
      <div className="mt-6 flex flex-col gap-4">
        <div>
          <Label>New Password</Label>
          <Input
            className="mt-1"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
          />
        </div>
        <div>
          <Label>Confirm Password</Label>
          <Input
            className="mt-1"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
          />
        </div>
        <Button onClick={handleSubmit} disabled={saving} className="gap-2">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {isReset ? "Reset Password" : "Set Password"}
        </Button>
        {!isReset && (
          <p className="text-center text-sm text-muted-ink">
            Already set your password?{" "}
            <a
              href={
                eventId
                  ? "/login?redirect=" + encodeURIComponent("/organizer/scan/" + eventId)
                  : "/login"
              }
              className="font-medium text-brand-purple hover:underline"
            >
              Log in
            </a>
          </p>
        )}
      </div>
    </div>
  );
}