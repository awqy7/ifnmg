type ActivityRef = { activity_id: string; title: string; reason: string };
export type Risk = ActivityRef & { risk: "low" | "medium" | "high" };
type RiskSummary = { average_delay_days: number | null; items: Risk[] };
type Issue = ActivityRef & { due?: string };
type Slot = ActivityRef & {
  course_name: string; due: string; effort_hours: number; start_by: string;
};
export interface Week {
  days: { date: string; items: Slot[] }[];
  conflicts: Issue[];
  backlog: (Issue & { due: string })[];
  summary: { scheduled: number; unscheduled_ids: string[] };
}
export interface Contract {
  deliverable: string;
  format: string;
  weight: number | null;
  estimated_effort: "leve" | "medio" | "pesado";
  rubric: string[];
  checklist: string[];
  tips: string[];
  truncado: boolean;
}

export const badges = {
  low: ["Risco baixo", "text-campus"],
  medium: ["Risco médio", "text-prazo"],
  high: ["Risco alto", "text-atraso"],
};

export function riskMap(summary: RiskSummary) {
  return new Map(summary.items.map(item => [item.activity_id, item]));
}

const local = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit",
  hour: "2-digit", minute: "2-digit",
});

export function startBy(value: string) {
  return "Comece até " + local.format(new Date(value));
}

export function issues({ conflicts, backlog }: Pick<Week, "conflicts" | "backlog">) {
  const ids = new Set(backlog.map(item => item.activity_id));
  return [
    { title: "Conflitos", items: conflicts.filter(item => !ids.has(item.activity_id)) },
    { title: "Backlog", items: backlog },
  ].filter(group => group.items.length);
}

export function failure(status: number, retry: string | null) {
  const messages: Record<number, string> = {
    401: "Sua sessão expirou. Entre novamente.",
    403: "Você não tem acesso a este conteúdo.",
    404: "Conteúdo indisponível. Atualize a lista de atividades.",
    409: "O enunciado mudou. Atualize o contrato.",
    422: "O enunciado precisa de pelo menos 20 caracteres úteis.",
    429: "Limite atingido. " + (retry && /^\d+$/.test(retry)
      ? "Tente novamente em " + retry + " s." : "Tente novamente mais tarde."),
  };
  return messages[status] || "Não foi possível carregar os dados. Tente novamente.";
}

export class CoachUnavailable extends Error {}

async function request<T>(path: string, method = "GET"): Promise<T> {
  const { sessionFetch } = await import("./api");
  const response = await sessionFetch("/api/" + path, {
    credentials: "include", method, cache: "no-store",
  }).catch(() => null);
  if (response?.status === 404 && path === "risk/summary") throw new CoachUnavailable();
  if (!response?.ok) throw new Error(failure(response?.status ?? 0, response?.headers.get("Retry-After") ?? null));
  return response.json();
}

export const coach = {
  week: () => request<Week>("planner/week"),
  risks: () => request<RiskSummary>("risk/summary").then(riskMap),
  contract: (id: string) => request<Contract>("activities/" + encodeURIComponent(id) + "/contract", "POST"),
};
