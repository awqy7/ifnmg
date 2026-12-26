import type { Activity } from "./activity-order";

const normalize = (text = "") => (text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const completed = (a: Activity) => ["submitted", "manual_completed"].includes(a.status);

export function filterActivities(items: Activity[], query: string, course = "", status = "all") {
  const term = normalize(query.trim());
  return items.filter(a => (!course || a.course_name === course) &&
    (status === "all" || status === a.status || (status === "done" && completed(a))) &&
    (!term || [a.title, a.course_name, a.description, a.type].some(v => normalize(v ?? "").includes(term))));
}

export function weekly(items: Activity[], now: Date, target?: number) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const week = items.filter(a => {
    const date = Date.parse(a.due_date || "");
    return date >= +start && date < +end;
  });
  return { total: week.length, done: week.filter(completed).length,
    goal: target && Number.isInteger(target) && target > 0 ? Math.min(target, week.length) : week.length };
}

export type Journal = { note: string; items: { text: string; done: boolean }[] };
export function toggle(data: Journal, index: number): Journal {
  return { ...data, items: data.items.map((item, i) => i === index ? {...item, done: !item.done} : item) };
}

export function journalKey(server: string, user: unknown, id: string) {
  return "daily:v1:" + JSON.stringify([server, user, id]);
}

export function readJournal(key: string, storage?: Pick<Storage, "getItem">): Journal {
  try {
    const data = JSON.parse((storage ?? localStorage).getItem(key) || "null");
    if (typeof data?.note === "string" && Array.isArray(data.items) &&
      data.items.every((item: Journal["items"][number]) =>
        typeof item?.text === "string" && typeof item.done === "boolean")) return data;
  } catch { /* Storage may be disabled. */ }
  return { note: "", items: [] };
}

export function saveJournal(key: string, data: Journal, storage?: Pick<Storage, "setItem">) {
  try {
    (storage ?? localStorage).setItem(key, JSON.stringify(data));
    return true;
  } catch { return false; }
}
