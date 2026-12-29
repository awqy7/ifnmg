import { useRef, useState } from "react";
import { CalendarDays, CheckCircle2, X } from "lucide-react";
import { Activity, deadline, weekly } from "@/lib/activity-order";
import { ActivityRow } from "../activities/ActivityRow";

const labels = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const dayLabel = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" });

export function WeekOverview({ items, today, open }: {
  items: Activity[];
  today: Date;
  open: (id: string, item: Activity) => void;
}) {
  const selectedButton = useRef<HTMLButtonElement>(null);
  const [chosen, setChosen] = useState<number>();
  const { total, done } = weekly(items, today);
  const current = (today.getDay() + 6) % 7;
  const days = labels.map((label, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() + index - current);
    date.setHours(0, 0, 0, 0);
    const end = new Date(date).setHours(24);
    const rows = items.filter(item => {
      const due = deadline(item.due_date);
      return due >= +date && due < end;
    });
    return { date, label, rows };
  });
  const selected = days.find(day => +day.date === chosen);
  return (
    <section className="week-view">
      <h2><CalendarDays size={21} aria-hidden />Esta semana</h2>
      <div className="week-days">
        {days.map(({date, label, rows}, index) =>
          <button ref={+date === chosen ? selectedButton : undefined} key={+date} aria-pressed={+date === chosen}
            aria-current={index === current ? "date" : undefined}
            title={dayLabel.format(date)}
            onClick={() => setChosen(+date === chosen ? undefined : +date)}>
            {label} <strong>{date.getDate()}</strong>
            <span className="sr-only">, {rows.length} {rows.length === 1 ? "atividade" : "atividades"}</span>
            <span className={rows.length ? "has-deadline" : ""}/>
          </button>)}
      </div>
      {selected ? <div className="day-selection">
        <div className="flex items-center justify-between gap-2">
          <strong>{dayLabel.format(selected.date)}</strong>
          <button className="action justify-center" onClick={()=>{selectedButton.current?.focus(); setChosen(undefined);}} aria-label="Fechar dia"><X size={18} /></button>
        </div>
        {selected.rows.map(item=><ActivityRow key={item.id} item={item} today={today} open={open}/>)}
        {!selected.rows.length && <p role="status">Nenhum prazo neste dia.</p>}
      </div> : total > 0 ?
        <div className="week-progress">
          <p><CheckCircle2 size={18} aria-hidden />Concluídas <strong>{done} de {total}</strong></p>
          <progress aria-label="Atividades concluídas na semana" value={done} max={total}/>
        </div> : <p>Sem prazos nesta semana.</p>}
    </section>
  );
}
