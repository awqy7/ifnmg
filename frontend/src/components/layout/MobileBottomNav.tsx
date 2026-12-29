"use client";

import { BookOpen, CheckSquare, Home, LayoutGrid, MessageSquare } from "lucide-react";
import type { ViewType } from "@/components/dashboard/Dashboard";


interface MobileBottomNavProps {
  currentView: ViewType;
  onNavigate: (view: ViewType) => void;
  onOpenMenu: () => void;
}

const mainItems: Array<{ id: ViewType; label: string; icon: typeof Home }> = [
  { id: "home", label: "Hoje", icon: Home },
  { id: "atividades", label: "Atividades", icon: CheckSquare },
  { id: "estudo", label: "Estudos", icon: BookOpen },
  { id: "chat", label: "Chat", icon: MessageSquare },
];

export default function MobileBottomNav({
  currentView,
  onNavigate,
  onOpenMenu,
}: MobileBottomNavProps) {
  const current = mainItems.findIndex(item => item.id === currentView);
  const selected = current < 0 ? mainItems.length : current;
  return (
    <nav className="bottom-links fixed inset-x-0 z-30 flex lg:hidden" aria-label="Navegação móvel">
      <span className="nav-lens" aria-hidden style={{ transform: `translateX(${selected * 100}%)` }} />
      {mainItems.map(({ id, label, icon: Icon }) =>
        <button key={id} onClick={() => onNavigate(id)} aria-current={currentView === id ? "page" : undefined}>
          <Icon size={22} aria-hidden />{label}
        </button>)}
      <button onClick={onOpenMenu} aria-current={current < 0 ? "page" : undefined}><LayoutGrid size={22} aria-hidden />Mais</button>
    </nav>
  );
}
