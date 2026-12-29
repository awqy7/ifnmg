"use client";

import { PushCard } from "@/components/Push";
import { WeekOverview } from "./WeekOverview";
import WeekPlan from "./WeekPlan";
import { memo, useContext, useCallback, useEffect, useMemo, useState, useRef } from "react";
import type { StudyStart, ViewType } from "./Dashboard";
import { useAuth } from "@/contexts/AuthContext";
import { useSync } from "@/contexts/SyncContext";
import { Activity, sortActivities, dailyPlan, deadline, weekly } from "@/lib/activity-order";
import { Risks } from "../activities/RiskBadge";
import type { Week } from "@/lib/coach";
import { ActivityRow, fullDate, statusLabel } from "../activities/ActivityRow";
import { useOffline } from "@/hooks/use-offline";
import { DeadlineClock } from "./DeadlineClock";
import { Almanac } from "../layout/Almanac";
import { CalendarDays, ArrowRight, ArrowUpRight, Clock3, Layers, ListChecks, MessageCircle, ChevronDown, FileText, ScanText } from "lucide-react";
import { briefingApi, dashboardApi } from "@/lib/api";
import Markdown from "@/components/Markdown";

import type { useActivities } from "@/hooks/use-activities";
import { ActivityJournal } from "../activities/Journal";

interface StudyActivity extends Activity {
  course_id?: string;
  opened_at?: string | null;
  first_seen?: string | null;
  topic?: string;
  reading?: { title: string; excerpt: string } | null;
}

interface DashboardHomeProps {
  legacy?: boolean;
  riskError: string;
  list: ReturnType<typeof useActivities>;
  target: string;
  setTarget: (value: string) => void;
  onNavigate: (view: ViewType) => void;
  openChat: (courseId?: string, question?: string) => void;
  startStudy: (start: StudyStart) => void;
  openActivity: (activityId: string, item?: Activity) => void;
}

export default function DashboardHome({ legacy, riskError, onNavigate, openChat, startStudy, openActivity, list, target, setTarget }: DashboardHomeProps) {
  const { user } = useAuth();
  const { syncing } = useSync();
  const [briefing, setBriefing] = useState<any | null>(null);
  const [loadingBriefing, setLoadingBriefing] = useState(true);
  const [generatingBriefing, setGeneratingBriefing] = useState(false);
  const [pendingActivities, setPendingActivities] = useState<Activity[]>([]);
  const [latest, setLatest] = useState<StudyActivity | null>();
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
      setLatest(snapshot.latest_activity);
      setPendingActivities(sortActivities<Activity>(snapshot.pending_activities || []));
      setReceived(new Date().toLocaleString("pt-BR"));
      setCourses(snapshot.courses || []);
    } catch (error) {
      if (version !== briefingId.current) return;
      setDataError(error instanceof Error ? error.message : "Não foi possível carregar a matéria.");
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
  // Servidores anteriores e falhas do resumo ainda permitem consultar a lista local.
  const study: StudyActivity | null | undefined = latest === undefined ? focus : latest;
  const due = deadline(focus?.due_date);
  const nextDue = deadline(next?.due_date);
  const studyDue = deadline(study?.due_date);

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
      const deadlines = [nextDue, studyDue].filter(time => time > now);
      timer = window.setTimeout(refresh, Math.min(minute, Math.min(midnight, ...deadlines) - now) + 10);
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [due, nextDue, studyDue]);
  const heading = useRef<HTMLHeadingElement>(null);
  const waiting = !received && (loadingBriefing || (!list.received && list.loading));
  const agenda = focus ? [focus, ...upcoming] : [];
  useEffect(() => {
    if (!waiting && document.activeElement === document.body) heading.current?.focus();
  }, [waiting]);

  return (
    <div className="journal front-page">
      {(dataError || offline) && <p role="alert">
        {offline ? "Sem conexão. Os dados podem estar desatualizados." : dataError}
        {received && " Última consulta em " + received + "."}
        {!offline && <button className="action ml-2" disabled={loadingBriefing} onClick={loadData}>Tentar novamente</button>}
      </p>}
      {waiting ? <p className="py-6 text-grafite" role="status">Buscando a última atividade…</p> :
        study ? <>
          <div className="cover priority">
            <Almanac />
            <div className="cover-copy">
              <div className="release">
                <Layers size={16} aria-hidden/>
                {latest ? "Última atividade" : "Atividade em foco"}
              </div>
              <h1 ref={heading} tabIndex={-1} className="headline">{study.course_name}</h1>
              <p className="study-assignment">{study.title}</p>
            </div>
            <div className="lead">
              <div className="study-dates">
                <ReleaseDate activity={study} today={date} />
                {study.status === "pending" || study.status === "late"
                  ? <DeadlineLabel due={studyDue} today={date} value={study.due_date} />
                  : <span>{statusLabel(study.status)}</span>}
              </div>
              <button className="action" onClick={() => openActivity(study.id, study)}>
                Abrir atividade <ArrowUpRight size={16} aria-hidden/>
              </button>
            </div>
          </div>
          <StudyBrief activity={study} startStudy={startStudy} openChat={openChat}/>
        </> : <div className="cover welcome">
          <Almanac />
          <div className="cover-copy">
            <h1 ref={heading} tabIndex={-1} className="headline">
              {syncing ? "Buscando suas atividades…" : dataError ? "Matéria indisponível" : "Nenhuma atividade disponível."}
            </h1>
          </div>
          <button className="primary" onClick={()=>onNavigate("estudo")}>Ir para estudos <ArrowRight size={17}/></button>
        </div>}
      {syncing && study && <p role="status" className="mt-4 text-grafite">Sincronizando com o Virtual2…</p>}
      <details className="agenda-more">
        <summary><CalendarDays size={20} aria-hidden/>Agenda e prazos<ChevronDown size={18} aria-hidden/></summary>
        <div className="columns-plan">
          <section className="upcoming">
            <div className="agenda-title">
              <h2><ListChecks size={22} aria-hidden />Pendências</h2>
              <button className="action" aria-label="Ver todas as atividades" onClick={() => onNavigate("atividades")}>
                Ver todas <ArrowRight size={16}/>
              </button>
            </div>
            {agenda.map(item =>
              <ActivityRow key={item.id} item={item} today={date} open={openActivity} />)}
            {!agenda.length && !list.loading && !list.error && <p className="text-grafite">Nenhuma atividade em aberto.</p>}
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
        </div>
        {focus && Number.isFinite(due) && <div className="agenda-clock">
          <DeadlineClock due={due} now={+date} />
          <div><strong>{focus.title}</strong><p>{fullDate(focus.due_date)}</p></div>
        </div>}
      </details>
      <details className="agenda-more">
      <summary><ListChecks size={20} aria-hidden/>Plano semanal e metas<ChevronDown size={18} aria-hidden/></summary>
      {!offline && <PushCard />}
      {riskError && <p role="status">Riscos indisponíveis. {riskError} Recarregue a página para tentar novamente.</p>}
      <WeeklyGoal target={target} setTarget={setTarget} list={list} today={new Date(date).setHours(0,0,0,0)} />
      {legacy === false && <WeekPlan onWeek={setWeek} open={openActivity} />}
      {legacy && <p className="text-grafite">Planejamento automático indisponível neste servidor. Consulte os próximos dias em Agenda e prazos.</p>}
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
  );
}

function StudyBrief({ activity, startStudy, openChat }: {
  activity: StudyActivity;
} & Pick<DashboardHomeProps, "startStudy" | "openChat">) {
  const { title, course_id, course_name, topic, reading } = activity;
  const description = activity.description?.trim();
  const subject = topic && topic !== title ? topic : "";
  const excerpt = reading?.excerpt !== description ? reading?.excerpt : "";
  const text = [[subject, title].filter(Boolean).join(" · "), description, excerpt || reading?.title].filter(Boolean).join("\n\n");
  return <section className="study-brief" aria-labelledby="study-heading">
    <h2 id="study-heading"><ScanText size={21} aria-hidden/>O que estudar</h2>
    {subject && <h3>{subject}</h3>}
    {description && <p>{description}</p>}
    {reading && (excerpt || reading.title !== subject) &&
      <div className="study-reading">
        <FileText size={20} aria-hidden />
        <div>
          <strong>{reading.title === subject ? "Resumo do tópico" : reading.title}</strong>
          {excerpt && <p>{excerpt}</p>}
        </div>
      </div>}
    {!description && !excerpt && <p className="text-grafite">
      {reading ? "Comece pelo material indicado e confira as instruções na atividade."
        : "Ainda não há enunciado ou leitura para este tópico. Abra a atividade para conferir as instruções."}
    </p>}
    {(activity.status === "pending" || activity.status === "late") && <ActivityJournal id={activity.id} nextStep/>}
    <div className="study-actions">
      <button className="primary" onClick={() => startStudy({ courseId: course_id, text })}>
        Estudar agora <ArrowRight size={18} aria-hidden/>
      </button>
      <button className="action" onClick={() => openChat(course_id,
        `O que preciso revisar em ${course_name} para a atividade “${title}”${subject ? " sobre " + subject : ""}? Me ajude a praticar com exemplos.`)}>
        <MessageCircle size={18} aria-hidden/>Perguntar ao tutor
      </button>
    </div>
  </section>;
}

function ReleaseDate({ activity, today }: { activity: StudyActivity; today: Date }) {
  const time = deadline(activity.opened_at ?? activity.first_seen);
  if (!Number.isFinite(time)) return null;
  const date = new Date(time);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const day = date.toDateString() === today.toDateString() ? "hoje"
    : date.toDateString() === yesterday.toDateString() ? "ontem"
    : "em " + date.toLocaleDateString("pt-BR", {day:"2-digit", month:"2-digit",
      year:date.getFullYear() === today.getFullYear() ? undefined : "numeric"});
  return <time dateTime={date.toISOString()} title={fullDate(date.toISOString())}>
    {activity.opened_at ? "Aberta" : "Detectada"} {day}
  </time>;
}

function DeadlineLabel({ due, today, value }: { due: number; today: Date; value: string | null }) {
  if (!Number.isFinite(due)) return <p className="due-label">{fullDate(value)}</p>;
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
