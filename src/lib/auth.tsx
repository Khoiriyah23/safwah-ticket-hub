import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

// export const API_BASE = "https://server.safwahtickets.com";
export const API_BASE = import.meta.env.VITE_API_BASE;
const TOKEN_KEY = "safwah_token";
const USER_KEY = "safwah_user";

export type User = {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: "buyer" | "organizer" | string;
  isVerified?: boolean;
  isGuest?: boolean;
  avatar?: string;
};

type AuthContextValue = {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function readStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // Initialize synchronously from localStorage so the first paint already
  // reflects the signed-in state — no spinner flash or header flicker while
  // the session is re-validated in the background.
  const [token, setToken] = useState<string | null>(readStoredToken);
  const [user, setUser] = useState<User | null>(() =>
    readStoredToken() ? readStoredUser() : null,
  );
  const [isLoading, setIsLoading] = useState(() => !!readStoredToken() && !readStoredUser());

  useEffect(() => {
    const stored = readStoredToken();
    if (!stored) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/auth/me`, {
          headers: { Authorization: `Bearer ${stored}` },
        });
        if (res.status === 401 || res.status === 403) {
          // The server rejected the token — the session really is over.
          if (!cancelled) {
            window.localStorage.removeItem(TOKEN_KEY);
            window.localStorage.removeItem(USER_KEY);
            setToken(null);
            setUser(null);
          }
          return;
        }
        // Transient server errors keep the stored session.
        if (!res.ok) return;
        const data = await res.json();
        const u: User = data.user;
        if (!u) return;
        if (!cancelled) {
          setToken(stored);
          setUser(u);
          window.localStorage.setItem(USER_KEY, JSON.stringify(u));
        }
      } catch {
        // Network failure (offline, flaky connection, mid-redirect hiccup) —
        // keep the stored session instead of logging the user out.
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = (t: string, u: User) => {
    window.localStorage.setItem(TOKEN_KEY, t);
    window.localStorage.setItem(USER_KEY, JSON.stringify(u));
    setToken(t);
    setUser(u);
  };

    const logout = () => {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  };
  const refreshUser = async () => {
    const stored = readStoredToken();
    if (!stored) return;
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        headers: { Authorization: `Bearer ${stored}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      const u: User = data.user;
      if (!u) return;
      setUser(u);
      window.localStorage.setItem(USER_KEY, JSON.stringify(u));
    } catch {
      // Network failure — leave the current user state as-is.
    }
  };
  return (
    <AuthContext.Provider
      value={{ user, token, isLoading, isAuthenticated: !!token, login, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
