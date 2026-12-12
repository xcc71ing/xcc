"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, ApiError } from "./api";
import type { SessionUser } from "./types";

const TOKEN_KEY = "cp.token";

type SessionState = {
  user: SessionUser | null;
  token: string | null;
  loading: boolean;
  login: (account: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
};

const SessionContext = createContext<SessionState>({
  user: null,
  token: null,
  loading: true,
  login: async () => {},
  logout: async () => {},
  reload: async () => {}
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user && !window.location.pathname.startsWith("/login")) router.replace("/login");
  }, [loading, user, router]);

  const load = useCallback(async (nextToken: string | null) => {
    if (!nextToken) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await api<{ user: SessionUser }>("/api/auth/session", { token: nextToken });
      setUser(data.user);
      setToken(nextToken);
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(localStorage.getItem(TOKEN_KEY));
  }, [load]);

  const login = useCallback(async (account: string, password: string) => {
    const data = await api<{ token: string; user: SessionUser }>("/api/auth/login", {
      method: "POST",
      body: { account, password }
    });
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    await load(data.token);
  }, [load]);

  const logout = useCallback(async () => {
    const stored = localStorage.getItem(TOKEN_KEY);
    if (stored) {
      try {
        await api("/api/auth/logout", { method: "POST", token: stored });
      } catch {
        // 会话失效时直接清理本地状态。
      }
    }
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const reload = useCallback(async () => {
    await load(localStorage.getItem(TOKEN_KEY));
  }, [load]);

  const value = useMemo(
    () => ({ user, token, loading, login, logout, reload }),
    [user, token, loading, login, logout, reload]
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  return useContext(SessionContext);
}

