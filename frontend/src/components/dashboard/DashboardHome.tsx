"use client";

import WeekPlan from "./WeekPlan";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { ViewType } from "./Dashboard";
import { useAuth } from "@/contexts/AuthContext";
import { useSync } from "@/contexts/SyncContext";
import { Activity, sortActivities, firstFocus } from "@/lib/activity-order";
import { ActivityRow } from "../activities/ActivityRow";
import { useOffline } from "@/hooks/use-offline";
import { ArrowRight } from "lucide-react";
import { briefingApi, dashboardApi } from "@/lib/api";
import Markdown from "@/components/Markdown";

import type { useActivities } from "@/hooks/use-activities";
import { weekly } from "@/lib/daily";

interface DashboardHomeProps {
  list: ReturnType<typeof useActivities>;
  target: string;
  setTarget: (value: string) => void;
  search: () => void;
  onNavigate: (view: ViewType) => void;
  openChat: (courseId?: string) => void;
  openActivity: (activityId: string, item?: Activity) => void;
}

export default function DashboardHome({ onNavigate, openChat, openActivity, list, search, target, setTarget }: DashboardHomeProps) {
  const { user } = useAuth();
  const { syncing } = useSync();
  const [briefing, setBriefing] = useState<any | null>(null);
  const [loadingBriefing, setLoadingBriefing] = useState(true);
  const [generatingBriefing, setGeneratingBriefing] = useState(false);
  const [pendingActivities, setPendingActivities] = useState<Activity[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [dataError, setDataError] = useState<string | null>(null);
  const offline = useOffline();
  const [received, setReceived] = useState("");
  const [generationError, setGenerationError] = useState("");
  const briefingId = useRef(0);

  const loadData = useCallback(async () => {
    const version = ++briefingId.current;
    setGeneratingBriefing(false);
    setGenerationError("");
    setLoadingBriefing(true);
    setDataError(null);
    try {
      const snapshot = await dashboardApi.getSnapshot();
      if (version !== briefingId.current) return;
      setBriefing(snapshot.briefing);
      setPendingActivities(sortActivities<Activity>(snapshot.pending_activities || []));
      setReceived(new Date().toLocaleString("pt-BR"));
      setCourses(snapshot.courses || []);
    } catch (error) {
      if (version !== briefingId.current) return;
      setDataError(error instanceof Error ? error.message : "Não foi possível carregar o painel.");
    } finally {
      if (version === briefingId.current) setLoadingBriefing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const invalidate = () => { briefingId.current++; };
    return invalidate;
  }, [loadData]);

  useEffect(() => {
    const handleRefresh = () => loadData();
    window.addEventListener("data-refresh", handleRefresh);
    return () => window.removeEventListener("data-refresh", handleRefresh);
  }, [loadData]);

  const handleGenerateBriefing = async () => {
    if (syncing || generatingBriefing) return;
    setGenerationError("");
    const version = ++briefingId.current;
    setLoadingBriefing(false);
    setGeneratingBriefing(true);
    try {
      const res: any = await briefingApi.generate();
      if (version !== briefingId.current) return;
      if (res && res.content) {
        setBriefing(res);
      } else {
        const today = await briefingApi.getToday();
        if (version === briefingId.current) setBriefing(today);
      }
    } catch (error) {
      if (version !== briefingId.current) return;
      setGenerationError(error instanceof Error ? error.message : "Não foi possível gerar o briefing.");
    } finally {
      if (version === briefingId.current) setGeneratingBriefing(false);
    }
  };

  const focus = firstFocus(pendingActivities);
  const pending = briefing?.metrics?.pending ?? pendingActivities.filter(a => a.status === "pending").length;
  const late = briefing?.metrics?.late ?? pendingActivities.filter(a => a.status === "late").length;
  return (
    <div className="journal">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h1>Hoje</h1>
        <time className="text-grafite">{new Date().toLocaleDateString("pt-BR", { dateStyle: "full" })}</time>
      </div>
      {loadingBriefing && <p role="status">Consultando prazos e resumo…</p>}
      {(offline || dataError) && <p role="alert">
        {offline ? "Sem conexão." : dataError} {received && "Consulta de " + received + ". "}
        <button className="action" onClick={loadData} disabled={offline || loadingBriefing}>Tentar novamente</button>
      </p>}
      {focus ? <ActivityRow item={focus} focus open={openActivity} /> :
        received && <p>Nenhuma atividade em aberto com prazo válido.</p>}
      <button className="action mt-2 gap-2" onClick={() => onNavigate("atividades")}>Ver atividades <ArrowRight size={18} /></button>
      <button className="action ml-2" onClick={search}>Buscar atividades (Ctrl/⌘ K)</button>
      <WeeklyGoal target={target} setTarget={setTarget} list={list} />
      <WeekPlan open={openActivity} />
      {received && <>
        <section>
          <h2>Resumo do dia</h2>
          <p className="tabular-nums"><strong>{pending}</strong> {pending === 1 ? "pendente" : "pendentes"}, <strong>{late}</strong> em atraso.
            {briefing?.metrics?.due_24h != null && " Prazos nas próximas 24 horas: " + briefing.metrics.due_24h + "."}</p>
          {!!briefing?.awaiting_confirmation?.length && <button className="action" onClick={() => onNavigate("atividades")}>
            Aguardando confirmação ({briefing.awaiting_confirmation.length})
          </button>}
          <div className="reading mt-4">
            {briefing?.content ? <Markdown content={briefing.content} /> : <p>Resumo ainda não gerado.</p>}
          </div>
          {generationError && <p role="alert">{generationError}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-x-3">
            <button className="action" disabled={syncing || generatingBriefing || offline} onClick={handleGenerateBriefing}>
              {generatingBriefing ? "Gerando resumo…" : "Gerar resumo"}
            </button>
            <small className="text-grafite">Usa uma solicitação de IA.</small>
          </div>
          <p className="text-sm text-grafite">{syncing ? "Sincronizando com o Virtual2…" :
            user?.moodle_last_sync && "Última sincronização com o Virtual2 em " + new Date(user.moodle_last_sync).toLocaleString("pt-BR")}</p>
        </section>
        {!!briefing?.study_plan?.length && <section>
          <h2>Plano de estudo</h2>
          {briefing.study_plan.map((item: any, index: number) =>
            <button className="action flex w-full gap-3 text-left" key={index} onClick={() => openActivity(item.id)}>
              <span className="w-20 shrink-0 tabular-nums">{item.minutes} min</span>{item.label} · {item.course_name}
            </button>)}
        </section>}
        <section>
          <h2>Estudar com o tutor</h2>
          {courses.map(course => <button key={course.id} className="action w-full text-left" onClick={() => openChat(course.id)}>
            {course.name} ({course.pending_activities || 0})
          </button>)}
          <div className="flex flex-wrap gap-4">
            <button className="action" onClick={() => openChat()}>Abrir chat</button>
            <button className="action" onClick={() => onNavigate("cursos")}>Ver disciplinas</button>
          </div>
        </section>
      </>}
    </div>
  );
}

function WeeklyGoal({ list, target, setTarget }: Pick<DashboardHomeProps, "list" | "target" | "setTarget">) {
  const today = new Date().setHours(0, 0, 0, 0);
  const { total, done, goal } = useMemo(
    () => weekly(list.activities, new Date(today), Number(target)),
    [list.activities, today, target],
  );
  return <section>
    <h2>Esta semana</h2>
    {list.loading ? <p>Consultando atividades…</p> : list.error ?
      <button className="action" onClick={list.loadActivities}>Tentar carregar a semana novamente</button> :
      !total ? <p>Semana livre de entregas. Aproveite para descansar ou revisar no seu ritmo.</p> : <>
        <p role="status">{done} de {total} atividades da semana concluídas</p>
        <progress aria-label="Progresso da meta semanal" className="my-3 block h-3 w-full accent-campus"
          value={Math.min(done, goal)} max={goal} />
        <label>Minha meta
          <select value={goal === total ? "" : target} onChange={e => setTarget(e.target.value)}>
            <option value="">Todas as atividades</option>
            {Array.from({ length: total - 1 }, (_, i) =>
              <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
        </label>
        <p className="mt-2 text-grafite">{done >= goal ? "Meta alcançada. Aproveite seu ritmo!" : "Ajuste a meta ao tempo que você tem."}</p>
      </>}
  </section>;
}
