import { memo, useEffect, useRef, useState } from "react";
import { coach, issues, startBy, type Week } from "@/lib/coach";
import { RiskBadge } from "../activities/RiskBadge";

const dateLabel = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short", day: "2-digit", month: "2-digit", timeZone: "UTC",
});

export default memo(function WeekPlan({ open, onWeek }: { onWeek: (week: Week) => void; open: (id: string) => void }) {
  const [week, setWeek] = useState<Week>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const result = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    coach.week().then(data => {
      if (active) { setWeek(data); onWeek(data); }
    }).catch(err => {
      if (active) setError(err.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [revision, onWeek]);

  useEffect(() => {
    if (revision && !loading) result.current?.focus();
  }, [revision, loading]);

  const groups = week ? issues(week) : [];
  const scheduled = week?.days.some(day => day.items.length);
  return (
    <section aria-labelledby="week-heading">
      <div className="flex flex-wrap items-center justify-between">
        <h2 id="week-heading">Sua semana</h2>
        <button className="action" disabled={loading} onClick={() => {
          setLoading(true);
          setError("");
          setRevision(value => value + 1);
        }}>Atualizar semana</button>
      </div>
      {loading && <p role="status">Consultando a agenda…</p>}
      <div ref={result} tabIndex={-1} className="break-words">
        {error && <p role="alert">{error} {week && "Exibindo o plano anterior."}</p>}
        {week && !scheduled && !groups.length && <p>Nada planejado — descanse ou antecipe revisões</p>}
        {week && <>
          <p className="text-sm text-grafite">Horário de Brasília</p>
          <ol className="mt-3 divide-y divide-linha">
            {week.days.map(day => (
              <li key={day.date} className="grid gap-1 py-2 sm:grid-cols-[8rem_1fr]">
                <time dateTime={day.date} className="font-semibold tabular-nums">{dateLabel.format(new Date(day.date))}</time>
                <div className="min-w-0 space-y-3">
                  {!day.items.length && <span className="text-grafite">Livre</span>}
                  {day.items.map(item => (
                    <div key={item.activity_id}>
                      <button className="text-left font-semibold text-campus hover:underline"
                        onClick={() => open(item.activity_id)}>{item.title}</button>
                      <RiskBadge id={item.activity_id} />
                      <p>{item.course_name} · {item.effort_hours.toLocaleString("pt-BR")} h</p>
                      <p className="text-sm tabular-nums">{startBy(item.start_by)}</p>
                      <p className="text-sm text-grafite">{item.reason}</p>
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ol>
          {groups.map(group => (
            <div key={group.title} className="mt-4 space-y-2">
              <h3 className="font-bold uppercase tracking-wide">{group.title}</h3>
              {group.items.map(item => (
                <div key={item.activity_id}>
                  <button className="text-left font-semibold text-campus underline"
                    onClick={() => open(item.activity_id)}>{item.title}</button>
                  <RiskBadge id={item.activity_id} />
                  <p>{item.reason}</p>
                </div>
              ))}
            </div>
          ))}
        </>}
      </div>
    </section>
  );
});
