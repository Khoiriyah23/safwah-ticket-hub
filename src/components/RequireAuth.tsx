import { useEffect, useRef, type ReactNode } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";

export function RequireAuth({
  children,
  role,
}: {
  children: ReactNode;
  role?: ("buyer" | "organizer" | "admin" | "scanner")[];
}) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      navigate({ to: "/login", search: { redirect: pathnameRef.current } as never, replace: true });
      return;
    }
       if (role && user && !role.includes(user.role as (typeof role)[number])) {
      navigate({ to: "/", replace: true });
    }
  }, [isAuthenticated, isLoading, user, role, navigate]);
  if (
    isLoading ||
    !isAuthenticated ||
    (role && user && !role.includes(user.role as (typeof role)[number]))
  ) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-ink/20 border-t-ink" />
      </div>
    );
  }

  return <>{children}</>;
}

export function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      const params = new URLSearchParams(window.location.search);
      const redirect = params.get("redirect");
      const fallback =
        user?.role === "admin"
          ? "/admin"
          : user?.role === "organizer"
            ? "/organizer"
            : user?.role === "scanner"
              ? "/scanner"
              : "/my-tickets";
      navigate({ to: redirect || fallback, replace: true });
    }
  }, [isAuthenticated, isLoading, user, navigate]);

  if (isLoading || isAuthenticated) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-ink/20 border-t-ink" />
      </div>
    );
  }
  return <>{children}</>;
}
