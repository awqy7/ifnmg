"use client";

import { useActivities } from "@/hooks/use-activities";
import { coach, CoachUnavailable, type Risk } from "@/lib/coach";
import { Risks } from "../activities/RiskBadge";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Sidebar from "@/components/layout/Sidebar";
import TopBar from "@/components/layout/TopBar";
import DashboardHome from "@/components/dashboard/DashboardHome";
import NotificationSocket from "@/components/NotificationSocket";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import { Activity } from "@/lib/activity-order";

const LazyLoading = () => (
  <div className="flex min-h-64 items-center justify-center">
    <p role="status">Carregando…</p>
  </div>
);
const ActivityModal = dynamic(() => import("@/components/activities/ActivityModal"), { loading: LazyLoading });
const ActivitiesView = dynamic(() => import("@/components/activities/ActivitiesView"), { loading: LazyLoading });
const CoursesView = dynamic(() => import("@/components/courses/CoursesView"), { loading: LazyLoading });
const ChatView = dynamic(() => import("@/components/chat/ChatView"), { loading: LazyLoading });
const StudyToolsView = dynamic(() => import("@/components/study/StudyToolsView"), { loading: LazyLoading });
const SettingsView = dynamic(() => import("@/components/settings/SettingsView"), { loading: LazyLoading });

export type StudyStart = { courseId?: string; text: string };

export type ViewType =
  | "home"
  | "atividades"
  | "cursos"
  | "chat"
  | "estudo"
  | "configuracoes";

export default function Dashboard() {
  const [currentView, setCurrentView] = useState<ViewType>("home");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [chatInitialPrompt, setChatInitialPrompt] = useState<string | undefined>();
  const [chatInitialCourseId, setChatInitialCourseId] = useState<string | undefined>();
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);

  // No Safari o teclado pode reduzir só a área visual, mantendo o layout inteiro.
  useEffect(() => {
    const viewport = window.visualViewport;
    const shell = shellRef.current;
    if (!viewport || !shell) return;
    let initialHeight = window.innerHeight;
    const resize = () => {
      const editing = mainRef.current?.contains(document.activeElement)
        && document.activeElement?.matches("textarea,input:not([type=checkbox],[type=radio])");
      if (!editing) initialHeight = window.innerHeight;
      const keyboard = !!editing && viewport.scale === 1 && Math.max(initialHeight, window.innerHeight) - viewport.height > 100;
      shell.classList.toggle("keyboard-open", keyboard);
      if (keyboard) shell.style.setProperty("--visible-height", viewport.height + "px");
      else shell.style.removeProperty("--visible-height");
    };
    viewport.addEventListener("resize", resize);
    shell.addEventListener("focusout", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      shell.removeEventListener("focusout", resize);
    };
  }, []);

  useEffect(() => {
    const valid: ViewType[] = ["home", "atividades", "cursos", "chat", "estudo", "configuracoes"];
    const syncFromHistory = () => {
      const value = window.location.hash.replace("#", "") as ViewType;
      setCurrentView(valid.includes(value) ? value : "home");
    };
    syncFromHistory();
    window.addEventListener("hashchange", syncFromHistory);
    window.addEventListener("popstate", syncFromHistory);
    return () => {
      window.removeEventListener("hashchange", syncFromHistory);
      window.removeEventListener("popstate", syncFromHistory);
    };
  }, []);

  const list = useActivities();
  const [target, setTarget] = useState("");
  const [studyStart, setStudyStart] = useState<StudyStart>();
  const [focusSearch, setFocusSearch] = useState(false);
  const handleNavigate = useCallback((view: ViewType, start?: StudyStart) => {
    setStudyStart(start);
    setFocusSearch(false);
    if (view === "chat") {
      setChatInitialPrompt(undefined);
      setChatInitialCourseId(undefined);
    }
    setCurrentView(view);
    window.history.pushState(null, "", view === "home" ? window.location.pathname : `#${view}`);
    setMobileMenuOpen(false);
    mainRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  const search = useCallback(() => {
    const input = document.getElementById("activity-search");
    if (input) return input.focus();
    handleNavigate("atividades");
    setFocusSearch(true);
  }, [handleNavigate]);

  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "k" ||
          document.querySelector('[role="dialog"], dialog[open]')) return;
      e.preventDefault();
      search();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [search]);

  const openChat = (courseId?: string, prompt?: string) => {
    setChatInitialCourseId(courseId);
    setChatInitialPrompt(prompt);
    setCurrentView("chat");
    window.history.pushState(null, "", "#chat");
    setMobileMenuOpen(false);
  };

  const [preview, setPreview] = useState<Activity>();
  const openActivityModal = useCallback((activityId: string, item?: Activity) => {
    setPreview(item);
    setSelectedActivityId(activityId);
  }, []);

  const [risks, setRisks] = useState(new Map<string, Risk>());
  const [riskError, setRiskError] = useState("");
  const [legacy, setLegacy] = useState<boolean>();
  useEffect(() => {
    let active = true;
    // O servidor anterior ao treinador também precede a exportação de prazos.
    // Uma falha transitória não identifica uma versão antiga.
    coach.risks().then(data => {
      if (!active) return;
      setRisks(data);
      setLegacy(false);
    }).catch(error => {
      if (!active) return;
      const missing = error instanceof CoachUnavailable;
      setLegacy(missing);
      if (!missing) setRiskError(error.message);
    });
    return () => { active = false; };
  }, []);

  const viewMap: Record<ViewType, React.ReactNode> = {
    home: (
      <DashboardHome legacy={legacy} riskError={riskError} target={target} setTarget={setTarget} list={list}
        onNavigate={handleNavigate}
        startStudy={start => handleNavigate("estudo", start)}
        openChat={openChat}
        openActivity={openActivityModal}
      />
    ),
    atividades: <ActivitiesView canExport={legacy === false} list={list} focusSearch={focusSearch} openActivity={openActivityModal} />,
    cursos: <CoursesView openChat={openChat} />,
    chat: <ChatView initialPrompt={chatInitialPrompt} initialCourseId={chatInitialCourseId} />,
    estudo: <StudyToolsView initial={studyStart} />,
    configuracoes: <SettingsView />,
  };

  return (
    <div ref={shellRef} className="shell flex h-dvh overflow-hidden">
      <Sidebar
        currentView={currentView}
        onNavigate={handleNavigate}
        isOpen={sidebarOpen}
        mobileOpen={mobileMenuOpen}
        onToggleDesktop={() => setSidebarOpen((o) => !o)}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          search={search}
          onMenuToggle={() => setMobileMenuOpen((o) => !o)}
          onNavigate={handleNavigate}
          onOpenActivity={openActivityModal}
          isVisible
          currentView={currentView}
        />
        <main
          ref={mainRef}
          className="workspace flex-1 overflow-y-auto overscroll-contain"
        >
          <div className={currentView === "chat" ? "h-full" : "mx-auto w-full max-w-[1440px] p-4 sm:p-8"}>
            <div key={currentView} className={currentView === "chat" ? "h-full" : ""}>
              {riskError && currentView === "atividades" && <p role="status">Riscos indisponíveis. {riskError}</p>}
              <Risks.Provider value={risks}>{viewMap[currentView]}</Risks.Provider>
            </div>
          </div>
        </main>
      </div>

      {selectedActivityId && (
        <ActivityModal
          key={selectedActivityId}
          canAnalyze={legacy === false}
          preview={preview}
          activityId={selectedActivityId}
          onClose={() => setSelectedActivityId(null)}
          openChatWithContext={openChat}
        />
      )}

      <NotificationSocket />

      <MobileBottomNav
        currentView={currentView}
        onNavigate={handleNavigate}
        onOpenMenu={() => setMobileMenuOpen(true)}
      />
    </div>
  );
}
