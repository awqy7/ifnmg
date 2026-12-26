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
