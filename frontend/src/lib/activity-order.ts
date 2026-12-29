export const statuses = ["late", "pending", "submitted", "manual_completed", "closed"] as const;

export interface Activity {
  id: string;
  title: string;
  course_name: string;
  status: string;
  due_date: string | null;
  type?: string;
  description?: string | null;
  is_group_activity?: boolean;
}

const titles = new Intl.Collator("pt-BR", { sensitivity: "accent" });
const ranks = new Map<string, number>(statuses.map((status, index) => [status, index]));

export function deadline(value?: string | null) {
  if (!value || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:?\d\d)$/i.test(value)) return Infinity;
  const time = Date.parse(value);
  // Date.parse normaliza datas impossíveis, como 30 de fevereiro.
  if (!Number.isFinite(time) || new Date(value.slice(0, 10)).getUTCDate() !== Number(value.slice(8, 10))) return Infinity;
  return time;
}

export function sortActivities<T extends Pick<Activity, "title" | "status" | "due_date">>(items: readonly T[]): T[] {
  return items.map(item => ({
    item, rank: ranks.get(item.status) ?? statuses.length, time: deadline(item.due_date),
  })).sort((a, b) => a.rank - b.rank ||
    (a.time === b.time ? titles.compare(a.item.title, b.item.title) : a.time - b.time)
  ).map(entry => entry.item);
}

export function firstFocus(ordered: readonly Activity[]) {
  return ordered.find(item => (item.status === "late" || item.status === "pending") &&
    Number.isFinite(deadline(item.due_date)));
}

import type { Risk, Week } from "./coach";

export function dailyPlan(items: Activity[], risks: Map<string, Risk>, week?: Week, now = new Date()) {
  const starts = new Map(week?.days?.flatMap(day =>
    day.items.map(slot => [slot.activity_id, deadline(slot.start_by)] as const)));
  const weight = { high: 2, medium: 1, low: 0 };
  const open = items.filter(a => a.status === "pending" || a.status === "late");
  const due = (a: Activity) => deadline(a.due_date);
  const start = (a: Activity) => Math.min(due(a), starts.get(a.id) ?? Infinity);
  const risk = (a: Activity) => weight[risks.get(a.id)?.risk ?? "low"];
  // Preserve the existing ordering for ties. Already actionable tasks share priority.
  const priority = (a: Activity) => Math.max(now.getTime(), start(a));
  const [focus, ...rest] = open.sort((a,b) => priority(a) - priority(b) || risk(b) - risk(a));
  const upcoming = rest.sort((a,b) => due(a) - due(b));
  const hasTime = (a: Activity) => Number.isFinite(due(a)) && due(a) > +now && a.status !== "late";
  // Mesmo com uma fila de atrasos, mostre a próxima entrega que ainda está no prazo.
  const future = upcoming.findIndex(hasTime);
  if (future > 0) upcoming.unshift(...upcoming.splice(future, 1));
  const scheduled = future < 0 ? undefined : upcoming[0];
  const next = focus && hasTime(focus) && (!scheduled || due(focus) <= due(scheduled)) ? focus : scheduled;
  const late = open.filter(a => a.status === "late" || due(a) < +now).length;
  return { focus, next, upcoming: upcoming.slice(0,3), pending: open.length - late, late };
}

export function weekly(items: Activity[], now: Date, target?: number) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const week = items.filter(a => {
    const date = deadline(a.due_date);
    return date >= +start && date < +end;
  });
  return { total: week.length, done: week.filter(a => a.status === "submitted" || a.status === "manual_completed").length,
    goal: target && Number.isInteger(target) && target > 0 ? Math.min(target, week.length) : week.length };
}

// A escala visual cobre as últimas 24 horas. O texto cobre qualquer prazo.
export function deadlineClock(due: number, now: number) {
  if (!Number.isFinite(due)) return null;
  const delta = due - now;
  const minutes = Math.floor(Math.abs(delta) / 60_000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const value = delta === 0 ? "0 min" : minutes === 0 ? "<1 min"
    : days ? days + "d" + (days < 100 && hours % 24 ? " " + (hours % 24) + "h" : "")
    : hours ? hours + "h" + (minutes % 60 ? " " + String(minutes % 60).padStart(2,"0") + "min" : "")
    : minutes + " min";
  return {
    value,
    label: delta > 0 ? "Restante" : delta === 0 ? "Agora" : "Em atraso",
    fraction: Math.min(1, Math.max(0, delta / 86_400_000)),
  };
}
