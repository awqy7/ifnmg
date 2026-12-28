"use client";

import { ViewType } from "@/components/dashboard/Dashboard";
import { useRef } from "react";
import { useModalA11y } from "@/hooks/use-modal-a11y";
import {
  Home,
  CheckSquare,
  BookOpen,
  GraduationCap,
  MessageSquare,
  Library,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

interface SidebarProps {
  currentView: ViewType;
  onNavigate: (view: ViewType) => void;
  isOpen: boolean;
  mobileOpen?: boolean;
  onToggleDesktop: () => void;
  onCloseMobile: () => void;
}

const menuItems: { id: ViewType; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Hoje", icon: Home },
  { id: "atividades", label: "Atividades", icon: CheckSquare },
  { id: "cursos", label: "Disciplinas", icon: BookOpen },
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "estudo", label: "Estudos", icon: Library },
  { id: "configuracoes", label: "Ajustes", icon: Settings },
];

export default function Sidebar({
  currentView,
  onNavigate,
  isOpen,
  mobileOpen = false,
  onToggleDesktop,
  onCloseMobile,
}: SidebarProps) {
  const { user, logout } = useAuth();
  const showFull = isOpen || mobileOpen;

  const panel = useRef<HTMLElement>(null);
  useModalA11y(panel, { open: mobileOpen, onClose: onCloseMobile });

  return (
    <>
      {mobileOpen && <div onClick={onCloseMobile} className="fixed inset-0 z-40 bg-black/50 lg:hidden" />}
      <aside ref={panel} role={mobileOpen ? "dialog" : undefined} aria-modal={mobileOpen || undefined}
        aria-label="Menu principal"
        className={`rail fixed inset-y-0 left-0 z-50 flex-col overflow-y-auto border-r border-linha bg-folha p-3 lg:static lg:flex ${mobileOpen ? "flex" : "hidden"} ${showFull ? "w-60" : "w-20"}`}>
        <button className="masthead" aria-label="IFNMG Assistente" onClick={() => onNavigate("home")}>
          <GraduationCap size={38} aria-hidden />{showFull && <span>IFNMG <em>Assistente</em></span>}
        </button>
        <nav aria-label="Principal" className="my-6 space-y-1">
          {menuItems.map(({id, label, icon: Icon}) =>
            <button key={id} aria-label={label} title={label} aria-current={currentView === id ? "page" : undefined}
              onClick={() => onNavigate(id)}><Icon size={20} />{showFull && label}</button>)}
        </nav>
        <div className="mt-auto border-t border-linha pt-3">
          {showFull && <p className="reader"><span aria-hidden>{user?.name?.trim().slice(0,1)}</span>{user?.name}</p>}
          <button onClick={logout} aria-label="Sair"><LogOut size={19} />{showFull && "Sair"}</button>
          <button onClick={mobileOpen ? onCloseMobile : onToggleDesktop} aria-label={showFull ? "Recolher menu" : "Expandir menu"}>
            {showFull ? <><ChevronLeft size={19} />Recolher menu</> : <ChevronRight size={19} />}
          </button>
        </div>
      </aside>
    </>
  );
}
