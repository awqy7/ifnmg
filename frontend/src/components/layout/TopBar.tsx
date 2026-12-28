"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useSync } from "@/contexts/SyncContext";
import { ViewType } from "@/components/dashboard/Dashboard";
import { useOffline } from "@/hooks/use-offline";
import {
  Bell, Search,
  Menu,
  Settings,
  Mail,
  RefreshCw,
  ArrowUpRight,
} from "lucide-react";
import { moodleApi, notificationsApi } from "@/lib/api";


interface TopBarProps {
  search: () => void;
  onMenuToggle: () => void;
  onNavigate: (view: ViewType) => void;
  onOpenActivity?: (activityId: string) => void;
  isVisible?: boolean;
  currentView?: ViewType;
}

export default function TopBar({
  search, onMenuToggle,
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

  const offline = useOffline();
  const [countError,setCountError] = useState(false);
  const [listState,setListState] = useState("loading");
  const [saving,setSaving] = useState(false);
  const [feedback,setFeedback] = useState("");
  const countRequest = useRef(0);
  const listRequest = useRef(0);

  const fetchUnread = useCallback(async () => {
    const request = ++countRequest.current;
    try {
      const res = await notificationsApi.unreadCount();
      if(request !== countRequest.current) return;
      setUnreadCount(res.count);
      setCountError(false);
    } catch { if(request===countRequest.current) setCountError(true); }
  }, []);

  const loadNotifications = useCallback(async () => {
    const request = ++listRequest.current;
    setListState("loading");
    try {
      const list = await notificationsApi.list();
      if(request !== listRequest.current) return;
      setNotifications(list);
      setListState("ready");
    } catch { if(request===listRequest.current) setListState("error"); }
  }, []);

  useEffect(()=>{
    if(!showNotifications || offline) return;
    loadNotifications();
    window.addEventListener("notif-refresh",loadNotifications);
    return ()=>window.removeEventListener("notif-refresh",loadNotifications);
  },[showNotifications,offline,loadNotifications]);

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
    if (!showNotifications) {
      setFeedback("");
      if(!offline) { setListState("loading"); void fetchUnread(); }
    }
    setShowNotifications(!showNotifications);
  };

  async function mark(id?:string) {
    setSaving(true);
    setFeedback("");
    try {
      if(id) await notificationsApi.markRead(id);
      else await notificationsApi.markAllRead();
      ++listRequest.current;
      ++countRequest.current;
      setNotifications(prev=>prev.map(n=>!id || n.id===id ? {...n,is_read:true} : n));
      setUnreadCount(c=>id ? Math.max(0,c-1) : 0);
      setFeedback(id ? "Aviso marcado como lido." : "Todos os avisos marcados como lidos.");
      void fetchUnread();
      if(listState==="loading") void loadNotifications();
    } catch { setFeedback("Não foi possível confirmar a leitura. Tente novamente."); }
    finally { setSaving(false); }
  }

  return (
    <header hidden={!isVisible} className="bar relative z-30 border-b border-linha">
      <div className="flex items-center gap-1 px-2 sm:px-6">
        <button onClick={onMenuToggle} className="lg:hidden" aria-label="Abrir menu"><Menu size={21} /></button>
        <span className="masthead mr-auto lg:hidden"><span className="brand-mark" aria-hidden="true" />IFNMG</span>
        <button className="quick-find lg:mr-auto" onClick={search} aria-keyshortcuts="Control+k Meta+k">
          <Search size={18} /><span className="sr-only lg:not-sr-only">Buscar atividades</span>
          <kbd className="hidden lg:inline">Ctrl K</kbd>
        </button>
        <button onClick={handleSync} disabled={syncing} aria-label={syncing ? "Sincronizando…" : "Sincronizar com o Virtual2"} title="Sincronizar com o Virtual2">
          <RefreshCw className={syncing ? "animate-spin" : ""} size={17} />
          <span className="hidden sm:inline">{syncing ? "Sincronizando…" : "Sincronizar"}</span>
        </button>
        <button onClick={() => onNavigate("configuracoes")} className="top-settings" aria-label={user?.moodle_connected ? "Ajustes" : "Conectar ao Virtual2"}>
          <Settings size={18} /><span className="hidden sm:inline">{user?.moodle_connected ? "Ajustes" : "Conectar ao Virtual2"}</span>
        </button>
        <div ref={notificationsRef} className="relative">
          <button ref={notificationsButtonRef} onClick={toggleNotifications}
            aria-expanded={showNotifications} aria-controls="notifications-panel">
            <Bell size={18} /><span className="sr-only sm:not-sr-only">Avisos</span>
            {!countError && unreadCount > 0 && <span className="font-mono tabular-nums rounded-selo bg-campus px-1 text-sobre-campus">{unreadCount}</span>}
            <span className="sr-only">{countError ? "contador indisponível" : unreadCount === 1 ? "não lido" : unreadCount ? "não lidos" : "0 não lidos"}</span>
          </button>
              {showNotifications && (
            <section id="notifications-panel" aria-label="Avisos"
              className="absolute right-0 mt-2 max-h-[70dvh] w-[min(29rem,calc(100vw-2rem))] overflow-auto rounded-foco border border-linha bg-papel p-5">
              <div className="flex flex-wrap items-center justify-between">
                <h2 className="text-xl font-bold">Avisos</h2>
                <button className="action" disabled={offline || saving} onClick={()=>{void loadNotifications();void fetchUnread();}}>Atualizar</button>
              </div>
              {offline && <p role="status">Sem conexão. Reconecte para atualizar.</p>}
              {countError && <p role="alert">Contador indisponível.</p>}
              {!offline && listState==="loading" && <p role="status">Carregando avisos…</p>}
              {listState==="error" && <p role="alert">Falha ao atualizar a lista.</p>}
              {listState==="ready" && !notifications.length && <p>Nenhum aviso por enquanto.</p>}
              {(notifications.some(n=>!n.is_read) || unreadCount>0) &&
                <button disabled={offline || saving} className="action" onClick={()=>mark()}>Marcar todos como lidos</button>}
              <p role="status">{saving ? "Confirmando leitura…" : feedback}</p>
              {notifications.map(n=>{
                const date = new Date(n.created_at);
                return <article key={n.id} className="border-t border-linha py-3">
                  <div className="flex flex-wrap justify-between gap-2">
                    <h3 className="font-bold">{n.title}</h3>
                    <time className="text-sm tabular-nums text-grafite">{n.created_at && Number.isFinite(date.getTime()) ?
                      date.toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"}) : "Data indisponível"}</time>
                  </div>
                  <p>{n.message}</p>
                  {n.is_read ? <p className="text-grafite">Lido</p> : <>
                    <span className="mr-3 inline-flex items-center gap-1 font-bold"><Mail size={16}/>Não lido</span>
                    <button className="action" aria-label={`Marcar como lido, ${n.title}`} disabled={saving || offline} onClick={()=>mark(n.id)}>Marcar como lido</button>
                  </>}
                  {n.related_id && onOpenActivity ? <button className="action w-full" onClick={()=>{setShowNotifications(false);onOpenActivity(n.related_id);}}>Abrir atividade</button>
                    : n.related_url && <a className="action" href={n.related_url} target="_blank" rel="noopener noreferrer">Abrir link</a>}
                </article>;
              })}
              <button className="action" onClick={()=>{setShowNotifications(false);onNavigate("atividades");}}>
                Ver todas as atividades <ArrowUpRight size={16}/>
              </button>
            </section>
              )}
        </div>
      </div>
      <p role="status" className="text-center text-sm text-grafite">{syncProgress}</p>
    </header>
  );
}
