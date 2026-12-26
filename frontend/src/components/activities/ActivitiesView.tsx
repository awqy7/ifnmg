"use client";

import { useState, useEffect, useRef } from "react";
import { CheckCircle2, RotateCcw } from "lucide-react";
import { Activity as ActivityItem, statuses, sortActivities } from "@/lib/activity-order";
import { ActivityRow, statusLabel } from "./ActivityRow";
import { useOffline } from "@/hooks/use-offline";
import { activitiesApi, api, saveDownloadedFile } from "@/lib/api";
import ManualCompletionDialog, { ManualCompletionReason } from "./ManualCompletionDialog";

interface ActivitiesViewProps {
  openActivity: (activityId: string, item: ActivityItem) => void;
}

export default function ActivitiesView({ openActivity }: ActivitiesViewProps) {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedForCompletion, setSelectedForCompletion] = useState<ActivityItem | null>(null);
  const [updating, setUpdating] = useState(false);
  const [filter, setFilter] = useState<string>("all");
  const offline = useOffline();
  const [received, setReceived] = useState("");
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

  const request = useRef(0);
  const [confirmationError, setConfirmationError] = useState("");

  const loadActivities = async () => {
    const token = ++request.current;
    setLoading(true);
    setError(null);
    try {
      const acts = await activitiesApi.list();
      if (token !== request.current) return;
      setActivities(sortActivities<ActivityItem>(acts));
      setReceived(new Date().toLocaleString("pt-BR"));
    } catch (err) {
      if (token !== request.current) return;
      setError(err instanceof Error ? err.message : "Não foi possível carregar as atividades.");
    }
    setLoading(false);
  };

  useEffect(() => {
    loadActivities();
    const invalidate = () => { request.current++; };
    const refresh = () => loadActivities();
    window.addEventListener("activity-status-changed", refresh);
    window.addEventListener("data-refresh", refresh);
    return () => {
      invalidate();
      window.removeEventListener("activity-status-changed", refresh);
      window.removeEventListener("data-refresh", refresh);
    };
  }, []);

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
      request.current++;
      setLoading(false);
      setActivities((prev) =>
        sortActivities(prev.map((activity) =>
          activity.id === selectedForCompletion.id ? { ...activity, ...result } : activity
        ))
      );
      setSelectedForCompletion(null);
    } catch (err) {
      setConfirmationError(err instanceof Error ? err.message : "Não foi possível atualizar a atividade.");
    } finally {
      setUpdating(false);
    }
  };

  const courses = Array.from(new Set(activities.map(a => a.course_name).filter(Boolean)))
    .sort((a,b) => a.localeCompare(b, "pt-BR"));
  const search = query.trim().toLocaleLowerCase("pt-BR");
  const rows = activities.filter(a =>
    (!course || a.course_name === course) &&
    (filter === "all" || a.status === filter ||
      (filter === "done" && ["submitted", "manual_completed"].includes(a.status))) &&
    [a.title, a.course_name, a.type].some(value => value?.toLocaleLowerCase("pt-BR").includes(search))
  );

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
        <label>Buscar
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Título, disciplina ou tipo" />
        </label>
      </div>
      <div className="my-3 flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-grafite">{loading ? "Carregando atividades…" :
          received && (rows.length === 1 ? "1 atividade" : rows.length + " atividades")}</p>
        {(course || query || filter !== "all") &&
          <button className="action" onClick={() => { setQuery(""); setCourse(""); setFilter("all"); }}>Limpar filtros</button>}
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
