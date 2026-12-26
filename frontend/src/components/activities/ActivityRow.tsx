import { memo, useContext } from "react";
import { badges as riskLabels } from "@/lib/coach";
import { Risks, RiskBadge } from "./RiskBadge";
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

export function fullDate(value: string | null) {
  const time = deadline(value);
  return Number.isFinite(time) ? new Date(time).toLocaleString("pt-BR", { dateStyle: "long", timeStyle: "short" })
    : value ? "Data indisponível (" + value + ")" : "Sem prazo";
}

export const ActivityRow = memo(function ActivityRow({ item, focus, open }: {
  item: Activity; focus?: boolean; open: (id: string, item: Activity) => void;
}) {
  const risk = useContext(Risks).get(item.id);
  const date = new Date(deadline(item.due_date));
  const course = item.course_name || "Disciplina IFNMG";
  const absolute = fullDate(item.due_date);
  const group = item.is_group_activity ? "Em grupo" : "";
  return (
    <button className={`entry ${focus ? "focus-entry rounded-foco bg-folha" : ""}`}
      onClick={() => open(item.id, item)}
      aria-label={[focus && "Foco", item.title, course, group, statusLabel(item.status), absolute, risk && riskLabels[risk.risk][0], risk?.reason].filter(Boolean).join(", ")}>
      <span className="deadline">
        {Number.isFinite(date.getTime()) ? <>
          {date.toDateString() === new Date().toDateString() && <span>Hoje</span>}
          <strong>{date.toLocaleTimeString("pt-BR", { timeStyle: "short" })}</strong>
          <span>{date.getDate()} {date.toLocaleString("pt-BR", { month: "short" }).replace(".", "")}</span>
          {date.getFullYear() !== new Date().getFullYear() && <span>{date.getFullYear()}</span>}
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
