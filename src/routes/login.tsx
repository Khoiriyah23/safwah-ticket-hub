import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth, API_BASE } from "@/lib/auth";
import { RedirectIfAuthed } from "@/components/RequireAuth";

type LoginSearch = { redirect?: string };

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [{ title: "Log In · Safwah" }],
  }),

  validateSearch: (s: Record<string, unknown>): LoginSearch => ({
    redirect: typeof s.redirect === "string" ? s.redirect : undefined,
  }),

  component: () => (
    <RedirectIfAuthed>
      <LoginPage />
    </RedirectIfAuthed>
  ),
});

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const search = useSearch({ from: "/login" }) as LoginSearch;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
        }),
      });

      if (res.status === 401) {
        setError("Incorrect email or password. Please try again.");
        return;
      }

      if (!res.ok) {
        setError("Something went wrong. Please try again.");
        return;
      }

      const data = await res.json();

      login(data.token, data.user);

      const redirect =
        search.redirect ||
        (data.user.role === "admin"
          ? "/admin"
          : data.user.role === "organizer"
            ? "/organizer"
            : "/my-tickets");

      navigate({
        to: redirect,
        replace: true,
      });
    } catch {
      setError(
        "Something went wrong. Please check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-[80vh] w-full flex-col items-center justify-center bg-gradient-gold px-4 py-12">
      <div className="w-full max-w-md">
          <div className="rounded-2xl border border-border-warm bg-surface p-6 shadow-sm">
          <div className="flex flex-col items-center text-center">
           <img src="/logo-mark-w.png" alt="Safwah" className="h-12 w-auto" />           
          <h1 className="mt-4 font-display text-3xl text-ink">
              Welcome back
            </h1>

            <p className="mt-1 text-sm text-muted-ink">
              Log in to your Safwah account
            </p>
          </div>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="email">Email address</Label>

              <Input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1"
              />
            </div>

                        <div>
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link
                  to="/forgot-password"
                  className="text-xs text-muted-ink hover:text-ink hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative mt-1">
                <Input
                  id="password"
                  type={showPw ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                />

                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-ink hover:text-ink"
                  aria-label={
                    showPw ? "Hide password" : "Show password"
                  }
                >
                  {showPw ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-brand-purple hover:underline"
              >
                Forgot password?
              </Link>
            </div>

            {error && (
              <p className="text-sm text-ember">
                {error}
              </p>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="h-11 w-full"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Log In"
              )}
            </Button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-muted-ink">
          Don't have an account?{" "}
          <Link
            to="/register"
            search={
              search.redirect
                ? { redirect: search.redirect }
                : undefined
            }
            className="font-medium text-brand-purple hover:underline"
          >
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}