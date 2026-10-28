import { GuestPasswordBanner } from "@/components/GuestPasswordBanner";
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Outlet, Link, createRootRouteWithContext, useRouterState } from "@tanstack/react-router";
import { VisitorTracker } from "@/components/VisitorTracker";
import { toast } from "sonner";
import { Header } from "../components/Header";
import { Footer } from "../components/Footer";
import { UpdateBanner } from "../components/UpdateBanner";
import { AuthProvider, useAuth } from "../lib/auth";
import { Toaster } from "../components/ui/sonner";
import { apiFetch } from "../lib/api";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-7xl font-bold text-ink">404</h1>
        <h2 className="mt-4 font-display text-xl text-ink">Page not found</h2>
        <p className="mt-2 text-sm text-muted-ink">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl bg-brand-purple px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-purple/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function VerificationBanner() {
  const { user, isAuthenticated } = useAuth();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  // Guests (auto-created at checkout) don't need to verify before buying
  if (!isAuthenticated || !user || user.isVerified || user.isGuest) return null;

  async function handleResend() {
    setSending(true);
    try {
      await apiFetch("/api/auth/resend-verification", { method: "POST" });
      toast.success("Verification email sent — check your inbox.");
      setSent(true);
    } catch (err) {
      toast.error(
        (err as { message?: string })?.message ?? "Could not resend. Try again shortly."
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex items-center justify-between gap-4 border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
      <span>⚠️ Please verify your email address to buy tickets or host events.</span>
      <button
        onClick={handleResend}
        disabled={sending || sent}
        className="shrink-0 font-medium underline hover:no-underline disabled:opacity-60"
      >
        {sent ? "Sent!" : sending ? "Sending…" : "Resend email"}
      </button>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAuthPage = pathname === "/login" || pathname === "/register";
  const hideFooter = pathname.startsWith("/organizer") || isAuthPage;
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <div className={`flex min-h-screen flex-col ${isAuthPage ? "bg-white" : "bg-paper"}`}>
          <Header />
          <VisitorTracker />
          <UpdateBanner />
          <VerificationBanner />
<GuestPasswordBanner />
          <main className="flex flex-1 flex-col">
            <Outlet />
          </main>
          {!hideFooter && <Footer />}
        </div>
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}