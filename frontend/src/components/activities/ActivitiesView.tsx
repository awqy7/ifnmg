"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { Activity as ActivityItem, statuses } from "@/lib/activity-order";
import { ActivityRow, statusLabel } from "./ActivityRow";
import { useOffline } from "@/hooks/use-offline";
import { api, saveDownloadedFile } from "@/lib/api";
import type { useActivities } from "@/hooks/use-activities";
import { filterActivities } from "@/lib/daily";
import { Download, Search } from "lucide-react";
import { ActivityJournal } from "./Journal";

interface ActivitiesViewProps {
  canExport: boolean;
  list: ReturnType<typeof useActivities>;
  focusSearch: boolean;
  openActivity: (activityId: string, item: ActivityItem) => void;
}

export default function ActivitiesView({ canExport, openActivity, list, focusSearch }: ActivitiesViewProps) {
  const { activities, loading, error, received, loadActivities } = list;
  const [filter, setFilter] = useState<string>("all");
  const offline = useOffline();
  const [course, setCourse] = useState("");
  const [query, setQuery] = useState("");

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);

  async function exportCalendar() {
    setExporting(true);
    setExportError(false);
    try {
      const { blob } = await api.download("/api/activities/export.ics");
      saveDownloadedFile({ blob, filename: "prazos-ifnmg.ics" });
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  }

  const courses = useMemo(() => Array.from(new Set(activities.map(a => a.course_name).filter(Boolean)))
    .sort((a, b) => a.localeCompare(b, "pt-BR")), [activities]);
  const rows = useMemo(() => filterActivities(activities, query, course, filter),
    [activities, query, course, filter]);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (focusSearch) input.current?.focus();
    return () => window.clearTimeout(timer.current);
  }, [focusSearch]);

  function clearSearch() {
    window.clearTimeout(timer.current);
    if (input.current) input.current.value = "";
    setQuery("");
    input.current?.focus();
  }

  return (
    <div className="journal">
      <div className="flex flex-wrap items-center justify-between gap-3">
      <h1>Atividades</h1>
      {canExport && <button type="button" className="action" disabled={exporting}
        onClick={exportCalendar}>
        <Download size={16}/>{exporting ? "Exportando…" : "Exportar .ics"}
      </button>}
      </div>
      {exportError && <p role="alert">Não foi possível exportar os prazos. Tente novamente.</p>}
      <div className="activity-filters">
        <div className="activity-search">
          <label className="sr-only" htmlFor="activity-search">Buscar atividades</label>
          <Search size={18} aria-hidden/>
          <input id="activity-search" ref={input} type="search" placeholder="Atividade ou disciplina"
            onChange={e => {
              const value = e.currentTarget.value;
              window.clearTimeout(timer.current);
              timer.current = window.setTimeout(() => setQuery(value), 200);
            }} />
        </div>
        <label>Disciplina
          <select value={course} onChange={e => setCourse(e.target.value)}>
            <option value="">Todas</option>
            {courses.map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label>Situação
          <select value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="all">Todas</option>
            {statuses.map(status => <option key={status} value={status}>{statusLabel(status)}</option>)}
            <option value="done">Entregues e concluídas</option>
          </select>
        </label>
      </div>
      <div className="my-3 flex flex-wrap items-center justify-between gap-2">
        <p role="status" aria-live="polite" className="text-grafite">{loading ? "Carregando atividades…" :
          received && (rows.length === 1 ? "1 atividade" : rows.length + " atividades")}</p>
        {(course || query || filter !== "all") &&
          <button className="action" onClick={() => { clearSearch(); setCourse(""); setFilter("all"); }}>Limpar filtros</button>}
      </div>
      {(offline || error) && <p role="alert">
        {offline ? "Sem conexão." : error} {received && "Consulta de " + received + ". "}
        <button className="action" disabled={loading || offline} onClick={loadActivities}>Tentar novamente</button>
      </p>}
      {!loading && !offline && !error && !rows.length &&
        <p>{activities.length ? "Nenhum resultado com estes filtros." : "Nenhuma atividade recebida."}</p>}
      <ul className="activities-list">
        {rows.map(item => (
          <li key={item.id} className="flex items-center border-t border-linha">
            <ActivityRow item={item} open={openActivity} />
            <ActivityJournal id={item.id} compact />
          </li>
        ))}
      </ul>
    </div>
  );
}
