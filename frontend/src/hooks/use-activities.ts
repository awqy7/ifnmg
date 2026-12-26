import { useEffect, useRef, useState } from "react";
import { activitiesApi } from "@/lib/api";
import { type Activity as ActivityItem, sortActivities } from "@/lib/activity-order";

export function useActivities() {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [received, setReceived] = useState("");
  const request = useRef(0);

  const loadActivities = async () => {
    const token = ++request.current;
    setLoading(true);
    setError(null);
    try {
      const acts = await activitiesApi.list();
      if (token !== request.current) return;
      setActivities(sortActivities<ActivityItem>(acts));
      setReceived(new Date().toLocaleString("pt-BR"));
    } catch (err) {
      if (token !== request.current) return;
      setError(err instanceof Error ? err.message : "Não foi possível carregar as atividades.");
    }
    setLoading(false);
  };

  useEffect(() => {
    loadActivities();
    const invalidate = () => { request.current++; };
    const refresh = () => loadActivities();
    window.addEventListener("activity-status-changed", refresh);
    window.addEventListener("data-refresh", refresh);
    return () => {
      invalidate();
      window.removeEventListener("activity-status-changed", refresh);
      window.removeEventListener("data-refresh", refresh);
    };
  }, []);

  function updateActivity(id: string, changes: Partial<ActivityItem>) {
    request.current++;
    setLoading(false);
    setActivities(prev => sortActivities(prev.map(item =>
      item.id === id ? { ...item, ...changes } : item
    )));
  }

  return { activities, loading, error, received, loadActivities, updateActivity };
}
