"use client";

import { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import Dashboard from "@/components/dashboard/Dashboard";
import LoginPage from "@/components/auth/LoginPage";


export default function Home() {
  const { user, loading } = useAuth();

  useEffect(() => {
    document.documentElement.dataset.theme = user?.theme || "system";
  }, [user?.theme]);

  if (loading) return <p role="status" className="grid min-h-dvh place-items-center">Verificando sessão…</p>;
  if (!user) return <LoginPage />;
  return <Dashboard />;
}
