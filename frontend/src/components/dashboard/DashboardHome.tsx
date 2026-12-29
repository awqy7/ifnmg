"use client";

import { PushCard } from "@/components/Push";
import { WeekOverview } from "./WeekOverview";
import WeekPlan from "./WeekPlan";
import { memo, useContext, useCallback, useEffect, useMemo, useState, useRef } from "react";
import { ViewType } from "./Dashboard";
import { useAuth } from "@/contexts/AuthContext";
import { useSync } from "@/contexts/SyncContext";
import { Activity, sortActivities, dailyPlan, deadline, weekly } from "@/lib/activity-order";
import { Risks, RiskBadge } from "../activities/RiskBadge";
import type { Week } from "@/lib/coach";
import { ActivityRow, fullDate } from "../activities/ActivityRow";
import { useOffline } from "@/hooks/use-offline";
import { DeadlineClock } from "./DeadlineClock";
import { Almanac } from "../layout/Almanac";
import { CalendarDays, ArrowRight, Clock3, BookOpen, ListChecks } from "lucide-react";
import { briefingApi, dashboardApi } from "@/lib/api";
import Markdown from "@/components/Markdown";

import type { useActivities } from "@/hooks/use-activities";
import { ActivityJournal } from "../activities/Journal";

interface DashboardHomeProps {
  riskError: string;
  list: ReturnType<typeof useActivities>;
  target: string;
  setTarget: (value: string) => void;
  onNavigate: (view: ViewType) => void;
  openChat: (courseId?: string) => void;
  openActivity: (activityId: string, item?: Activity) => void;
}

export default function DashboardHome({ riskError, onNavigate, openChat, openActivity, list, target, setTarget }: DashboardHomeProps) {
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

  const [week, setWeek] = useState<Week>();
  const risks = useContext(Risks);
  const items = list.received ? list.activities : pendingActivities;
  const [date, setDate] = useState(() => new Date());
  const { pending, late, focus, next, upcoming } = useMemo(
    () => dailyPlan(items, risks, week, date), [items, risks, week, date],
  );
  const due = deadline(focus?.due_date);
  const nextDue = deadline(next?.due_date);

  // O relógio, a prioridade e o calendário precisam virar juntos, inclusive ao reabrir a aba.
  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const now = Date.now();
      setDate(new Date(now));
      const elapsed = now - due;
      const minute = Number.isFinite(due)
        ? (elapsed > 0 ? 60_000 - elapsed % 60_000 : -elapsed % 60_000 || 1000)
        : 60_000;
      const midnight = new Date(now).setHours(24,0,0,0);
      timer = window.setTimeout(refresh, Math.min(minute, midnight - now, nextDue > now ? nextDue - now : Infinity) + 10);
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [due, nextDue]);
  const [seen, setSeen] = useState<boolean>();
  const heading = useRef<HTMLHeadingElement>(null);
  const key = user && "ifnmg:welcome:" + user.id; // localStorage is scoped to the server origin.
  useEffect(() => {
    if (!key) return;
    try { setSeen(localStorage.getItem(key) === "1"); }
    catch { setSeen(false); }
  }, [key]);
  const waiting = seen === undefined || (!seen && syncing) ||
    (!list.received && (list.loading || (!received && loadingBriefing)));
  const ready = !waiting && !!(list.received || received);
  useEffect(() => {
    if (ready && document.activeElement === document.body) heading.current?.focus();
  }, [ready, seen]);

  function finish() {
    if (!key) return;
    try { localStorage.setItem(key, "1"); } catch { /* Session only */ }
    setSeen(true);
    heading.current?.focus();
  }

  const hour = date.getHours();
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  return (
    <div className="journal front-page">
      {seen && ready && <div className="greeting">
        <p>{greeting}{user?.name?.trim() ? ", " + user.name.trim().split(/\s+/)[0] : ""}.</p>
        <time dateTime={date.toISOString()}><CalendarDays size={17} aria-hidden/>
          {date.toLocaleDateString("pt-BR", { weekday: "long", day:"numeric", month:"long" })}
        </time>
      </div>}
      <div className={seen && ready && focus ? "cover priority" : "cover welcome"}>
        {seen && ready && Number.isFinite(due) ? <DeadlineClock due={due} now={+date} /> : <Almanac />}
        <div className="cover-copy">
          {seen && ready && focus && <DeadlineLabel due={due} today={date} late={focus.status === "late"} />}
          <h1 ref={heading} tabIndex={-1} className={seen && ready ? "headline" : "mb-5"}>
            {!ready ? "Agenda de hoje" : !seen ? "Seu dia em 3 números" :
              focus ? focus.title : "Nenhuma atividade em aberto."}
          </h1>
          {waiting && <p role="status">Atualizando atividades e prazos…</p>}
          {(offline || (!list.received && list.error && dataError)) && <p role="alert">
            {offline ? "Sem conexão. Reconecte-se para atualizar os prazos." : "Não foi possível atualizar as atividades."}
            <button className="action" disabled={offline || list.loading} onClick={list.loadActivities}>Tentar novamente</button>
          </p>}
          {ready && !seen && <dl className="first-day mb-6 flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
            <div><dt>Pendentes</dt><dd>{pending}</dd></div>
            <div><dt>Atrasadas</dt><dd>{late}</dd></div>
            <div><dt>Próximo prazo</dt><dd>{next ? fullDate(next.due_date) : "Nenhum agendado"}</dd></div>
          </dl>}
        </div>
        {ready && focus && <article className="lead">
          {!seen && <h2>{focus.title}</h2>}
          <div className="lead-meta">
            <p><BookOpen size={16} aria-hidden/>{focus.course_name || "Disciplina IFNMG"}</p>
            <RiskBadge id={focus.id} />
          </div>
          {(!Number.isFinite(due) || (!seen && focus !== next)) &&
            <p className="lead-time"><Clock3 size={16} aria-hidden/>{fullDate(focus.due_date)}</p>}
          {seen && <ActivityJournal id={focus.id} nextStep />}
          <button className="primary" onClick={() => openActivity(focus.id, focus)}>
            Abrir atividade <ArrowRight size={17} aria-hidden/>
          </button>
        </article>}
        {ready && !seen && <button className="action gap-2" onClick={finish}>Ver minha agenda <ArrowRight size={17}/></button>}
        {ready && seen && !focus && <button className="primary" onClick={()=>onNavigate("estudo")}>Ir para estudos <ArrowRight size={17}/></button>}
      </div>
      {ready && seen && <div className="columns-plan">
        <section className="upcoming">
          <div className="agenda-title">
            <h2><ListChecks size={22} aria-hidden />Na sequência</h2>
            <button className="action" aria-label="Ver todas as atividades" onClick={() => onNavigate("atividades")}>
              Ver todas <ArrowRight size={16}/>
            </button>
          </div>
          {upcoming.map(item =>
            <ActivityRow key={item.id} item={item} today={date} open={openActivity} />)}
          {!upcoming.length &&
            <p className="text-grafite">Nenhum outro prazo em aberto.</p>}
        </section>
        {list.received ? <WeekOverview today={date} items={list.activities} open={openActivity} /> :
          <section className="week-view">
            <h2><CalendarDays size={21} aria-hidden />Esta semana</h2>
            <p role="status" className="mt-4">{list.loading ? "Carregando a semana…" :
              "A lista completa de atividades está indisponível."}</p>
            {!list.loading && <button className="action" disabled={offline} onClick={list.loadActivities}>
              Recarregar semana
            </button>}
          </section>}
      </div>}
      <div hidden={!seen}>
      {ready && seen && !offline && <PushCard />}
      <details className="mt-5 border-t border-linha">
      <summary className="cursor-pointer py-4 font-semibold text-campus">Ver mais · Semana, metas, resumo e tutor</summary>
      {riskError && <p role="status">Riscos indisponíveis. {riskError} Recarregue a página para tentar novamente.</p>}
      {dataError && <p role="alert">{dataError} {received && "Consulta de " + received}
        <button className="action" disabled={offline || loadingBriefing} onClick={loadData}>Tentar novamente</button>
      </p>}
      <WeeklyGoal target={target} setTarget={setTarget} list={list} today={new Date(date).setHours(0,0,0,0)} />
      <WeekPlan onWeek={setWeek} open={openActivity} />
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
          {generationError && <p role="alert">{generationError} Tente gerar o resumo novamente.</p>}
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
      </details>
      </div>
    </div>
  );
}

function DeadlineLabel({ due, today, late }: { due: number; today: Date; late: boolean }) {
  if (!Number.isFinite(due)) return <p className={late ? "due-label overdue" : "due-label"}>{late ? "Em atraso" : "Em foco"}</p>;
  const end = new Date(due);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const day = end.toDateString() === today.toDateString() ? "hoje"
    : end.toDateString() === tomorrow.toDateString() ? "amanhã"
    : "em " + end.toLocaleDateString("pt-BR", {
      day: "numeric", month: "short", year: end.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
    });
  const hour = end.toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit"});
  const past = due < +today;
  return <p className={past ? "due-label overdue" : "due-label"}>
    <Clock3 size={16} aria-hidden/>
    <time dateTime={end.toISOString()} title={fullDate(end.toISOString())}>
      {past ? "Venceu" : "Vence"} {day} às {hour}
    </time>
  </p>;
}

const WeeklyGoal = memo(function WeeklyGoal({ list, target, setTarget, today }: Pick<DashboardHomeProps, "list" | "target" | "setTarget"> & { today: number }) {
  const { total, done, goal } = useMemo(
    () => weekly(list.activities, new Date(today), Number(target)),
    [list.activities, today, target],
  );
  return <section>
    <h2>Metas da semana</h2>
    {list.loading ? <p>Consultando atividades…</p> : list.error ?
      <button className="action" onClick={list.loadActivities}>Tentar carregar a semana novamente</button> :
      !total ? <p>Semana livre de entregas. Aproveite para descansar ou revisar no seu ritmo.</p> : <>
        <p role="status">{done} de {total} atividades da semana concluídas</p>
        <progress aria-label="Progresso da meta semanal" className="my-3 block h-[2px] w-full accent-campus"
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
});
