import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, CheckCircle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { useAuth, type User } from "@/lib/auth";

export const Route = createFileRoute("/verify-email")({
  head: () => ({ meta: [{ title: "Verify Email · Safwah" }] }),
  component: VerifyEmailPage,
});

type Status = "verifying" | "success" | "error";

function VerifyEmailPage() {
  const { login, refreshUser } = useAuth();
  const search = new URLSearchParams(window.location.search);
  const token = search.get("token") ?? "";
  const [status, setStatus] = useState<Status>("verifying");
  const [errorMessage, setErrorMessage] = useState("");

  // Where the visitor was heading when they signed up (set by the guest sheet)
  const [returnTo] = useState(() => {
    try {
      const p = window.localStorage.getItem("safwah_return_to");
      return p && p.startsWith("/") && !p.startsWith("//") ? p : "/";
    } catch {
      return "/";
    }
  });

  useEffect(() => {
    if (status !== "success" || returnTo === "/") return;
    const t = setTimeout(() => {
      try {
        window.localStorage.removeItem("safwah_return_to");
      } catch {
        /* ignore */
      }
      window.location.assign(returnTo);
    }, 1200);
    return () => clearTimeout(t);
  }, [status, returnTo]);

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setErrorMessage("This link is missing its token — please use the link from your email.");
      return;
    }
    apiFetch<{ token?: string; user?: User }>("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        // The link proves mailbox ownership: the server returns a fresh
        // session (the one opened at checkout is retired on first verify).
        if (res.token && res.user) login(res.token, res.user);
        else await refreshUser();
        setStatus("success");
      })
      .catch((err) => {
        setStatus("error");
        setErrorMessage(
          (err as { message?: string })?.message ?? "This link is invalid or has expired.",
        );
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (status === "verifying") {
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-16 text-center">
        <Loader2 className="h-10 w-10 animate-spin text-muted-ink" />
        <p className="font-display text-xl text-ink">Verifying your email…</p>
      </div>
    );
  }

  if (status === "success") {
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-16 text-center">
        <CheckCircle className="h-10 w-10 text-sage" />
        <p className="font-display text-xl text-ink">Email verified</p>
        <p className="text-sm text-muted-ink">You can now buy tickets and host events.</p>
        <Button asChild className="mt-4">
          <a href={returnTo}>Continue</a>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-16 text-center">
      <XCircle className="h-10 w-10 text-muted-ink" />
      <p className="font-display text-xl text-ink">Verification failed</p>
      <p className="text-sm text-muted-ink">{errorMessage}</p>
    </div>
  );
}
