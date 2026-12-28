"use client";

import { BookOpen, CheckSquare, Home, LayoutGrid, MessageSquare } from "lucide-react";
import { ViewType } from "@/components/dashboard/Dashboard";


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
  return (
    <nav className="bottom-links fixed inset-x-0 bottom-0 z-30 flex border-t border-linha bg-folha lg:hidden" aria-label="Navegação móvel">
      {mainItems.map(({ id, label, icon: Icon }) =>
        <button key={id} onClick={() => onNavigate(id)} aria-current={currentView === id ? "page" : undefined}>
          <Icon size={22} />{label}
        </button>)}
      <button onClick={onOpenMenu} aria-current={["cursos","configuracoes"].includes(currentView) ? "page" : undefined}><LayoutGrid size={22} />Mais</button>
    </nav>
  );
}
