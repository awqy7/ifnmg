"use client";

import { PushProvider } from "@/components/Push";
import { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import Dashboard from "@/components/dashboard/Dashboard";
import LoginPage from "@/components/auth/LoginPage";


export default function Home() {
  const { user, loading } = useAuth();

  useEffect(() => {
    let theme = user?.theme || "system";
    try {
      if (user?.id && localStorage.getItem(`system-theme:${user?.id}`)) theme = "system";
    } catch { /* Armazenamento local indisponível. */ }
    document.documentElement.dataset.theme = theme;
  }, [user?.id, user?.theme]);

  if (loading) return <p role="status" className="grid min-h-dvh place-items-center">Verificando sessão…</p>;
  if (!user) return <LoginPage />;
  return <PushProvider key={user.id} id={String(user.id)}><Dashboard /></PushProvider>;
}
