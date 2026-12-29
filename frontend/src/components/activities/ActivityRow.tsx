import { memo, useId } from "react";
import { RiskBadge } from "./RiskBadge";
import { AlertCircle, Clock, Upload, CheckCircle2, Lock, HelpCircle, ChevronRight } from "lucide-react";
import { Activity, deadline } from "@/lib/activity-order";

const badges = new Map<string, [string, typeof Clock, string]>([
  ["late", ["Atrasada", AlertCircle, "text-atraso"]],
  ["pending", ["Pendente", Clock, "text-prazo"]],
  ["submitted", ["Entregue", Upload, "text-registro"]],
  ["manual_completed", ["Concluída manualmente", CheckCircle2, "text-registro"]],
  ["closed", ["Encerrada", Lock, "text-grafite"]],
]);

export function statusLabel(status: string) {
  return badges.get(status)?.[0] ?? "Estado não identificado";
}

export function Badge({ status }: { status: string }) {
  const [, Icon, color] = badges.get(status) ?? ["", HelpCircle, "text-grafite"];
  return <span className={`badge rounded-selo ${color}`}><Icon size={16} aria-hidden />{statusLabel(status)}</span>;
}

const longDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeStyle: "short" });
const shortTime = new Intl.DateTimeFormat("pt-BR", { timeStyle: "short" });
const shortMonth = new Intl.DateTimeFormat("pt-BR", { month: "short" });

export function fullDate(value: string | null) {
  const time = deadline(value);
  return Number.isFinite(time) ? longDate.format(time)
    : value ? "Data indisponível (" + value + ")" : "Sem prazo";
}

export const ActivityRow = memo(function ActivityRow({ item, focus, open, today = new Date() }: {
  item: Activity; focus?: boolean; today?: Date; open: (id: string, item: Activity) => void;
}) {
  const descriptionId = useId();
  const date = new Date(deadline(item.due_date));
  const hasDate = Number.isFinite(date.getTime());
  const isToday = hasDate && date.toDateString() === today.toDateString();
  const course = item.course_name || "Disciplina IFNMG";
  const absolute = fullDate(item.due_date);
  const group = item.is_group_activity ? "Em grupo" : "";
  return (
    <button className={`entry ${focus ? "focus-entry rounded-foco bg-folha" : ""}`}
      onClick={() => open(item.id, item)}
      aria-describedby={hasDate ? descriptionId : undefined}>
      {focus && <span className="sr-only">Foco</span>}
      <span className="deadline">
        {hasDate ? <>
          <span hidden id={descriptionId}>{absolute}</span>
          <strong>{shortTime.format(date)}</strong>
          {isToday ? <span className="today">Hoje</span>
            : <span>{date.getDate()} {shortMonth.format(date).replace(".", "")}</span>}
          {date.getFullYear() !== today.getFullYear() && <span>{date.getFullYear()}</span>}
        </> : absolute}
      </span>
      <span className="min-w-0">
        <strong className="block leading-snug">{item.title}</strong>
        <span className="mt-1 block text-[0.9375rem] text-grafite">{course}{group && " · Em grupo"}</span>
        <Badge status={item.status} />
        <RiskBadge id={item.id} />
      </span>
      <ChevronRight size={19} className="self-center text-campus" aria-hidden />
    </button>
  );
});
