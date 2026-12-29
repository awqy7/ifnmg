"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { invalidateSession, sessionGeneration, sessionFetch } from "@/lib/api";

interface User {
  id: string;
  name: string;
  email: string;
  moodle_connected: boolean;
  moodle_last_sync: string | null;
  ai_provider: string;
  theme: string;
  notification_settings?: Record<string, boolean | string>;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  busyServer: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

const API_BASE = "";

/**
 * Usa o cookie httpOnly pela mesma origem.
 */
async function apiFetch(path: string, options: RequestInit = {}) {
  const res = await sessionFetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers as Record<string, string> || {}),
    },
    credentials: "include",
  });
  return res;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyServer, setBusyServer] = useState(false);

  /**
   * Tenta recuperar o usuário autenticado.
   * O proxy mantém o cookie em primeira parte, inclusive no Safari/iOS.
   */
  const fetchMe = async (initial = false): Promise<User | null> => {
    const current = sessionGeneration();
    try {
      const res = await apiFetch("/api/auth/me");
      if (initial && current === sessionGeneration() && (res.status === 503 || res.status === 429)) {
        setBusyServer(true);
      }
      if (res.status === 401) {
        return null;
      }
      if (!res.ok) return null;
      return res.json();
    } catch {
      return null;
    }
  };

  useEffect(() => {
    const current = sessionGeneration();
    fetchMe(true)
      .then((me) => { if (current === sessionGeneration()) setUser(me); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const handleExpiredSession = () => setUser(null);
    window.addEventListener("auth-expired", handleExpiredSession);
    return () => window.removeEventListener("auth-expired", handleExpiredSession);
  }, []);

  const login = async (username: string, password: string) => {
    const res = await apiFetch("/api/auth/moodle-login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });

    if (!res.ok) {
      if (res.status === 503 || (res.status === 429 && !res.headers.get("content-type")?.includes("json"))) {
        throw new Error("Servidor ocupado. Aguarde um pouco e tente entrar novamente.");
      }
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(
        err.detail || "Não foi possível autenticar no Virtual2. Confira seu usuário e senha institucionais."
      );
    }

    const current = invalidateSession();
    const me = await fetchMe();
    if (current !== sessionGeneration()) return;
    if (!me) throw new Error("Não foi possível obter dados do usuário após login.");
    setUser(me);
  };

  const logout = async () => {
    const current = invalidateSession();
    try {
      const res = await apiFetch("/api/auth/logout", { method: "POST" });
      if (!res.ok) throw new Error();
    } catch {
      if (current !== sessionGeneration()) return;
      window.alert("Não foi possível confirmar a saída. Sua sessão pode continuar válida no servidor. Tente novamente.");
      return;
    }
    if (current !== sessionGeneration()) return;
    invalidateSession();
    setUser(null);
  };

  const refreshUser = async () => {
    const current = sessionGeneration();
    const me = await fetchMe();
    if (me && current === sessionGeneration()) setUser(me);
  };

  return (
    <AuthContext.Provider value={{ user, loading, busyServer, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return ctx;
}
