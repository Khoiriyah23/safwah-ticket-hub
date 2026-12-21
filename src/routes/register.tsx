import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { Ticket, Eye, EyeOff, Loader2, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useAuth, API_BASE } from "@/lib/auth";
import { RedirectIfAuthed } from "@/components/RequireAuth";

type RegisterSearch = { redirect?: string };

export const Route = createFileRoute("/register")({
  head: () => ({ meta: [{ title: "Sign Up · Safwah" }] }),
  validateSearch: (s: Record<string, unknown>): RegisterSearch => ({
    redirect: typeof s.redirect === "string" ? s.redirect : undefined,
  }),
  component: () => (
    <RedirectIfAuthed>
      <RegisterPage />
    </RedirectIfAuthed>
  ),
});

type Role = "buyer" | "organizer";
type Errors = Partial<Record<"name" | "email" | "password" | "confirm" | "form", string>>;

function RegisterPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const search = useSearch({ from: "/register" }) as RegisterSearch;

  const [role, setRole] = useState<Role>("buyer");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  type Values = { name: string; email: string; password: string; confirm: string };

  function validateValues(v: Values): Errors {
    const e: Errors = {};
    if (v.name.trim().length < 2) e.name = "Please enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) e.email = "Enter a valid email address.";
    if (v.password.length < 8) e.password = "Password must be at least 8 characters.";
    if (v.confirm !== v.password) e.confirm = "Passwords don't match.";
    return e;
  }

  function validate(): Errors {
    return validateValues({ name, email, password, confirm });
  }

  // Validate a single field on blur so leaving one field never surfaces
  // errors on fields the user hasn't interacted with yet.
  function validateField(field: keyof Errors) {
    setErrors((p) => ({ ...p, [field]: validate()[field] }));
  }

  // As the user types, re-check only fields already showing an error so a
  // corrected value clears its message immediately instead of on submit.
  function refreshErrors(next: Partial<Values>) {
    const fresh = validateValues({ name, email, password, confirm, ...next });
    setErrors((p) => {
      const updated: Errors = { ...p };
      for (const k of ["name", "email", "password", "confirm"] as const) {
        if (updated[k]) updated[k] = fresh[k];
      }
      return updated;
    });
  }

  async function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const v = validate();
    setErrors(v);
    if (Object.keys(v).length > 0) return;

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: name, email, password, role }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        // Use the server's own words rather than guessing from the status
        // code. This only looked for 409 while the API answers 400, so every
        // duplicate email was reported to the person as a connection problem
        // — and they retried, on a connection that was never the issue.
        const message = typeof data?.message === "string" ? data.message : "";
        const exists = res.status === 409 || /already exists|already registered/i.test(message);
        setErrors({ form: exists ? "exists" : message || "generic" });
        return;
      }
      login(data.token, data.user);
      const redirect =
        search.redirect || (data.user.role === "organizer" ? "/organizer" : "/my-tickets");
      navigate({ to: redirect, replace: true });
    } catch {
      setErrors({ form: "generic" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-[80vh] w-full flex-col items-center justify-center bg-white px-4 py-12">
      <div className="w-full max-w-md">
        <div className="rounded-2xl border border-border-warm bg-surface p-6 shadow-sm">
          <div className="flex flex-col items-center text-center">
            <img src="/logo-mark-w.png" alt="Safwah" className="h-12 w-auto" />
            <h1 className="mt-4 font-display text-3xl text-ink">Create your account</h1>
            <p className="mt-1 text-sm text-muted-ink">Join Safwah Ticketing — it's free</p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <RoleCard
              active={role === "buyer"}
              onClick={() => setRole("buyer")}
              icon={<Ticket className="h-5 w-5" />}
              label="I'm a Guest"
              desc="Buy tickets and claim event invitations"
            />
            <RoleCard
              active={role === "organizer"}
              onClick={() => setRole("organizer")}
              icon={<Calendar className="h-5 w-5" />}
              label="I'm an Organizer"
              desc="Create and manage events, sell tickets"
            />
          </div>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <Field label="Full name" error={errors.name}>
              <Input
                type="text"
                placeholder="Aisha Bello"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  refreshErrors({ name: e.target.value });
                }}
                onBlur={() => validateField("name")}
              />
            </Field>

            <Field label="Email address" error={errors.email}>
              <Input
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  refreshErrors({ email: e.target.value });
                }}
                onBlur={() => validateField("email")}
              />
            </Field>

            <Field label="Password" error={errors.password}>
              <div className="relative">
                <Input
                  type={showPw ? "text" : "password"}
                  placeholder="Min. 8 characters"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    refreshErrors({ password: e.target.value });
                  }}
                  onBlur={() => validateField("password")}
                  className="pr-10"
                />
                <PwToggle show={showPw} onClick={() => setShowPw((v) => !v)} />
              </div>
            </Field>

            <Field label="Confirm password" error={errors.confirm}>
              <div className="relative">
                <Input
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => {
                    setConfirm(e.target.value);
                    refreshErrors({ confirm: e.target.value });
                  }}
                  onBlur={() => validateField("confirm")}
                  className="pr-10"
                />
                <PwToggle show={showConfirm} onClick={() => setShowConfirm((v) => !v)} />
              </div>
            </Field>

            {errors.form === "exists" && (
              <p className="text-sm text-ember">
                An account with this email already exists.{" "}
                <Link
                  to="/login"
                  search={search.redirect ? { redirect: search.redirect } : undefined}
                  className="font-medium underline"
                >
                  Log in instead
                </Link>
              </p>
            )}
            {errors.form === "generic" && (
              <p className="text-sm text-ember">
                Something went wrong. Please check your connection and try again.
              </p>
            )}
            {errors.form && errors.form !== "exists" && errors.form !== "generic" && (
              <p className="text-sm text-ember">{errors.form}</p>
            )}

            <Button type="submit" disabled={loading} className="h-11 w-full">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Account"}
            </Button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-ink">
          Already have an account?{" "}
          <Link
            to="/login"
            search={search.redirect ? { redirect: search.redirect } : undefined}
            className="font-semibold text-brand-purple hover:underline"
          >
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}

function RoleCard({
  active,
  onClick,
  icon,
  label,
  desc,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  desc: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-colors",
        active
          ? "border-ink border-2 bg-ink/5"
          : "border-border-warm hover:border-ink/30 bg-transparent",
      )}
    >
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-ink/10 text-ink">
        {icon}
      </span>
      <span className="font-sans text-sm font-semibold text-ink">{label}</span>
      <span className="text-xs text-muted-ink">{desc}</span>
    </button>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1">{children}</div>
      {error && <p className="mt-1 text-xs text-ember">{error}</p>}
    </div>
  );
}

function PwToggle({ show, onClick }: { show: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-ink hover:text-ink"
      aria-label={show ? "Hide password" : "Show password"}
    >
      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  );
}
