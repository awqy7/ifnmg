"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { CheckCircle2, RotateCcw } from "lucide-react";
import { Activity as ActivityItem, statuses } from "@/lib/activity-order";
import { ActivityRow, statusLabel } from "./ActivityRow";
import { useOffline } from "@/hooks/use-offline";
import { activitiesApi, api, saveDownloadedFile } from "@/lib/api";
import ManualCompletionDialog, { ManualCompletionReason } from "./ManualCompletionDialog";

import type { useActivities } from "@/hooks/use-activities";
import { filterActivities } from "@/lib/daily";
import { ActivityJournal } from "./Journal";

interface ActivitiesViewProps {
  list: ReturnType<typeof useActivities>;
  focusSearch: boolean;
  openActivity: (activityId: string, item: ActivityItem) => void;
}

export default function ActivitiesView({ openActivity, list, focusSearch }: ActivitiesViewProps) {
  const { activities, loading, error, received, loadActivities, updateActivity } = list;
  const [selectedForCompletion, setSelectedForCompletion] = useState<ActivityItem | null>(null);
  const [updating, setUpdating] = useState(false);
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

  const [confirmationError, setConfirmationError] = useState("");
  const handleToggleStatus = (e: React.MouseEvent, activity: ActivityItem) => {
    e.stopPropagation();
    if (activity.status === "submitted") return;
    setConfirmationError("");
    setSelectedForCompletion(activity);
  };

  const handleManualCompletion = async (
    completed: boolean,
    reason: ManualCompletionReason,
    note?: string
  ) => {
    if (!selectedForCompletion) return;
    setConfirmationError("");
    setUpdating(true);
    try {
      const result = await activitiesApi.updateManualCompletion(
        selectedForCompletion.id,
        completed,
        reason,
        note
      );
      updateActivity(selectedForCompletion.id, result);
      setSelectedForCompletion(null);
    } catch (err) {
      setConfirmationError(err instanceof Error ? err.message : "Não foi possível atualizar a atividade.");
    } finally {
      setUpdating(false);
    }
  };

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
      <h1>Atividades</h1>
      <button type="button" className="mt-3 underline disabled:opacity-60" disabled={exporting}
        onClick={exportCalendar}>
        {exporting ? "Exportando…" : "Exportar .ics"}
      </button>
      {exportError && <p role="alert">Não foi possível exportar os prazos. Tente novamente.</p>}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
        <div><label htmlFor="activity-search">Buscar</label> <button className="text-campus underline" onClick={clearSearch}>Limpar busca</button>
          <input id="activity-search" ref={input} type="search" placeholder="Título, disciplina, descrição ou tipo"
            onChange={e => {
              const value = e.currentTarget.value;
              window.clearTimeout(timer.current);
              timer.current = window.setTimeout(() => setQuery(value), 200);
            }} />
        </div>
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
      <ul>
        {rows.map(item => (
          <li key={item.id} className="flex items-center border-t border-linha">
            <ActivityRow item={item} open={openActivity} />
            <ActivityJournal id={item.id} compact />
            {item.status !== "submitted" &&
              <button className="grid place-items-center text-campus"
                title={item.status === "manual_completed" ? "Desfazer conclusão" : "Marcar como concluída"}
                aria-label={(item.status === "manual_completed" ? "Desfazer conclusão de " : "Marcar como concluída ") + item.title}
                onClick={e => handleToggleStatus(e, item)}>
                {item.status === "manual_completed" ? <RotateCcw size={20} /> : <CheckCircle2 size={20} />}
              </button>}
          </li>
        ))}
      </ul>
      {selectedForCompletion && (
        <ManualCompletionDialog
          open={Boolean(selectedForCompletion)}
          activityTitle={selectedForCompletion.title}
          alreadyCompleted={selectedForCompletion.status === "manual_completed"}
          loading={updating}
          actionError={confirmationError}
          onClose={() => setSelectedForCompletion(null)}
          onConfirm={handleManualCompletion}
        />
      )}
    </div>
  );
}
