"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, ApiError } from "./api";
import type { Permission, SessionUser } from "./types";

const TOKEN_KEY = "um.token";

type SessionState = {
  user: SessionUser | null;
  permissions: Permission[];
  token: string | null;
  loading: boolean;
  login: (account: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
  has: (permission: Permission) => boolean;
};

const SessionContext = createContext<SessionState>({
  user: null,
  permissions: [],
  token: null,
  loading: true,
  login: async () => {},
  logout: async () => {},
  reload: async () => {},
  has: () => false
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user && !window.location.pathname.startsWith("/login")) router.replace("/login");
  }, [loading, user, router]);

  const loadSession = useCallback(async (nextToken: string | null) => {
    if (!nextToken) {
      setUser(null);
      setPermissions([]);
      setLoading(false);
      return;
    }
    try {
      const data = await api<{ user: SessionUser; permissions: Permission[] }>("/api/auth/session", { token: nextToken });
      setUser(data.user);
      setPermissions(data.permissions);
      setToken(nextToken);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setUser(null);
        setPermissions([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem(TOKEN_KEY);
    loadSession(stored);
  }, [loadSession]);

  const login = useCallback(async (account: string, password: string) => {
    const data = await api<{ token: string; user: SessionUser }>("/api/auth/login", {
      method: "POST",
      body: { account, password }
    });
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    await loadSession(data.token);
  }, [loadSession]);

  const logout = useCallback(async () => {
    const stored = localStorage.getItem(TOKEN_KEY);
    if (stored) {
      try {
        await api("/api/auth/logout", { method: "POST", token: stored });
      } catch {
        // 会话已失效时直接清理本地状态。
      }
    }
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setPermissions([]);
  }, []);

  const reload = useCallback(async () => {
    await loadSession(localStorage.getItem(TOKEN_KEY));
  }, [loadSession]);

  const value = useMemo<SessionState>(
    () => ({
      user,
      permissions,
      token,
      loading,
      login,
      logout,
      reload,
      has: (permission: Permission) => permissions.includes(permission)
    }),
    [user, permissions, token, loading, login, logout, reload]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  return useContext(SessionContext);
}

