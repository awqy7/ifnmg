"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useSync } from "@/contexts/SyncContext";
import { ViewType } from "@/components/dashboard/Dashboard";
import { Glass } from "glisse";
import {
  Bell,
  Menu,
  Settings,
  Check,
  FileText,
  RefreshCw,
  ArrowUpRight,
} from "lucide-react";
import { moodleApi, notificationsApi } from "@/lib/api";


interface TopBarProps {
  onMenuToggle: () => void;
  onNavigate: (view: ViewType) => void;
  onOpenActivity?: (activityId: string) => void;
  isVisible?: boolean;
  currentView?: ViewType;
}

export default function TopBar({
  onMenuToggle,
  onNavigate,
  onOpenActivity,
  isVisible = true,

}: TopBarProps) {
  const { user } = useAuth();
  const { syncing, syncProgress, triggerSync, setSyncing, setSyncProgress } = useSync();
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const notificationsButtonRef = useRef<HTMLButtonElement>(null);
  const hasAutoSynced = useRef(false);

  const fetchUnread = useCallback(async () => {
    try {
      const res = await notificationsApi.unreadCount();
      setUnreadCount(res.count);
    } catch {}
  }, []);

  const loadNotifications = async () => {
    try {
      const list = await notificationsApi.list();
      setNotifications(list);
    } catch {}
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };
    if (showNotifications) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [showNotifications]);

  useEffect(() => {
    if (!showNotifications) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setShowNotifications(false);
      notificationsButtonRef.current?.focus();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [showNotifications]);

  useEffect(() => {
    fetchUnread();
    const interval = setInterval(fetchUnread, 60000);
    window.addEventListener("notif-refresh", fetchUnread);
    return () => {
      clearInterval(interval);
      window.removeEventListener("notif-refresh", fetchUnread);
    };
  }, [fetchUnread]);

  const handleSync = async () => {
    await triggerSync();
  };

  useEffect(() => {
    if (!user?.moodle_connected || hasAutoSynced.current) return;
    hasAutoSynced.current = true;

    const initializeSync = async () => {
      try {
        const status = await moodleApi.getSyncStatus();
        if (status.running) {
          setSyncProgress(status.phase === "queued" ? "Preparando sincronização..." : "Sincronizando dados...");
          setSyncing(true);
          return;
        }
        const lastSync = user.moodle_last_sync ? new Date(user.moodle_last_sync).getTime() : 0;
        const isStale = !lastSync || Date.now() - lastSync > 30 * 60 * 1000;
        if (isStale) await triggerSync();
      } catch {
        // A home continua disponível com o último snapshot local.
      }
    };

    void initializeSync();
  }, [user, setSyncProgress, setSyncing, triggerSync]);

  const toggleNotifications = () => {
    if (!showNotifications) loadNotifications();
    setShowNotifications(!showNotifications);
  };

  const markAllRead = async () => {
    try {
      await notificationsApi.markAllRead();
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {}
  };

  const handleNotificationClick = async (notif: any) => {
    try {
      if (!notif.is_read) {
        await notificationsApi.markRead(notif.id);
        setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n)));
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    } catch {}
    setShowNotifications(false);
    if (notif.related_id && onOpenActivity) {
      onOpenActivity(notif.related_id);
    } else if (notif.related_url) {
      window.open(notif.related_url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <header hidden={!isVisible} className="bar relative z-30 border-b border-linha">
      <div className="flex items-center gap-1 px-2 sm:px-6">
        <button onClick={onMenuToggle} className="lg:hidden" aria-label="Abrir menu"><Menu size={21} /></button>
        <span className="mr-auto text-sm font-bold text-campus lg:hidden">IFNMG</span>
        <button onClick={handleSync} disabled={syncing} className="lg:mr-auto" aria-label="Sincronizar com o Virtual2" title="Sincronizar com o Virtual2">
          <RefreshCw className={syncing ? "animate-spin" : ""} size={17} />
          <span className="hidden sm:inline">{syncing ? "Sincronizando…" : "Sincronizar"}</span>
        </button>
        <button onClick={() => onNavigate("configuracoes")} aria-label="Ajustes">
          <Settings size={18} /><span className="hidden sm:inline">{user?.moodle_connected ? "Ajustes" : "Conectar ao Virtual2"}</span>
        </button>
        <div ref={notificationsRef} className="relative">
          <button ref={notificationsButtonRef} onClick={toggleNotifications} aria-label={`Avisos, ${unreadCount} não lidos`}
            aria-expanded={showNotifications} aria-controls="notifications-panel">
            <Bell size={18} />Avisos
            {unreadCount > 0 && <span className="rounded-selo bg-campus px-1 text-sobre-campus">{unreadCount}</span>}
          </button>
              {showNotifications && (
                <Glass
                  id="notifications-panel"
                  aria-label="Notificações"
                  className="absolute right-0 mt-3 w-[340px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-white/15 bg-ink-950/90 shadow-2xl backdrop-blur-2xl"
                >
                  <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Bell className="h-4 w-4 text-emerald-400" />
                      <span className="text-xs font-bold text-white">Notificações Acadêmicas</span>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
                      >
                        <Check className="h-3 w-3" /> Ler todas
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-white/[0.06]">
                    {notifications.length === 0 ? (
                      <div className="p-8 text-center text-xs text-zinc-400">
                        Nenhuma notificação no momento.
                      </div>
                    ) : (
                      notifications.slice(0, 10).map((notif) => (
                        <button
                          key={notif.id}
                          onClick={() => handleNotificationClick(notif)}
                          className={`flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-white/[0.05] ${
                            !notif.is_read ? "border-l-2 border-emerald-400 bg-emerald-500/[0.04]" : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100 line-clamp-1">
                              <FileText className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                              <span>{notif.title}</span>
                            </h4>
                            <span className="shrink-0 text-[10px] text-zinc-500">
                              {new Date(notif.created_at).toLocaleDateString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </div>
                          <p className="line-clamp-2 pl-5 text-[11px] text-zinc-400">{notif.message}</p>
                        </button>
                      ))
                    )}
                  </div>

                  <button
                    onClick={() => {
                      setShowNotifications(false);
                      onNavigate("atividades");
                    }}
                    className="flex w-full items-center justify-center gap-1.5 border-t border-white/[0.08] bg-white/[0.02] py-2.5 text-xs font-semibold text-emerald-400 transition-colors hover:bg-white/[0.06]"
                  >
                    Ver todas as atividades <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </Glass>
              )}
        </div>
      </div>
      <p role="status" className="text-center text-sm text-grafite">{syncProgress}</p>
    </header>
  );
}
