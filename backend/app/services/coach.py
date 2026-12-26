"""Cálculos puros com relógio UTC injetado."""
from collections import defaultdict
from datetime import UTC, datetime, time, timedelta
from statistics import mean

from app.services.datetime_utils import SAO_PAULO, to_utc_naive, utc_iso


def local_day(value):
    return value.replace(tzinfo=UTC).astimezone(SAO_PAULO).date()


def weekly_plan(activities, now):
    """Prioriza prazos próximos. Antecipa em caso de lotação, depois adia."""
    today = local_day(now)
    days = [{"date": (today + timedelta(days=i)).isoformat(), "items": []}
            for i in range(7)]
    overflow = []
    for a in sorted(activities, key=lambda a: (a.due_date, a.id)):
        if a.activity_type in ("resource", "url", "page"):
            continue
        contract = (a.raw_data or {}).get("contract") or {}
        hours = {"leve": .5, "medio": 2, "pesado": 4}.get(contract.get("estimated_effort"))
        reason = "Esforço do contrato"
        if not hours:
            hours = {"quiz": 1, "forum": .5}.get(a.activity_type, 2)
            reason = "Estimativa pelo tipo"
        target = a.due_date - timedelta(hours=hours * 1.3)
        index = max(0, (local_day(target) - today).days)
        if index >= 7:
            continue
        slots = [*range(index, -1, -1), *range(index + 1, 7)]
        slot = next((i for i in slots if len(days[i]["items"]) < 2), None)
        if slot is None:
            overflow.append(a.id)
            continue
        start = max(now, target)
        if slot != index:
            date = today + timedelta(days=slot)
            start = max(now, to_utc_naive(datetime.combine(date, time(9), SAO_PAULO)))
            reason += ", dia original lotado"
        if start > target:
            reason += ", início ideal já comprometido"
        if start >= a.due_date:
            reason += ", prazo ultrapassado no início sugerido"
        days[slot]["items"].append(dict(
            activity_id=a.id, title=a.title, course_name=a.course.name,
            due=utc_iso(a.due_date), effort_hours=hours, start_by=utc_iso(start),
            reason=reason + " (folga prevista de 30%)"))
    return {"days": days, "summary": {"scheduled": sum(len(d["items"]) for d in days),
                                     "unscheduled_ids": overflow}}


def risk_summary(activities, now):
    history = defaultdict(list)
    pending = []
    pressure = dict(overdue=0, within_3_days=0, within_7_days=0, later=0)
    for a in activities:
        if a.status == "submitted" and a.moodle_submission_at:
            history[a.activity_type or "outros"].append(
                (a.moodle_submission_at - a.due_date).total_seconds() / 86400)
        elif a.status in ("pending", "late"):
            left = (a.due_date - now).total_seconds() / 86400
            pending.append((a, left))
            bucket = ("overdue" if left < 0 else "within_3_days" if left <= 3
                      else "within_7_days" if left <= 7 else "later")
            pressure[bucket] += 1

    delays = [v for values in history.values() for v in values]
    average = mean(delays) if delays else None
    trends = {kind: mean(values) for kind, values in history.items()}
    urgent = pressure["overdue"] + pressure["within_3_days"]
    items = []
    for a, left in pending:
        level, reason = "low", "sem histórico suficiente"
        if delays:
            delay = trends.get(a.activity_type or "outros", average)
            # Um ponto por prazo próximo, atraso habitual e acúmulo.
            score = int(left <= 3) + int(delay > 0) + int(urgent >= 3 and left <= 7)
            level = "high" if left < 0 or score >= 2 else "medium" if score else "low"
            deadline = "prazo vencido" if left < 0 else f"vence em {left:.1f} dias"
            scope = a.activity_type if a.activity_type in trends else "geral"
            direction = "após" if delay > 0 else "antes de"
            timing = f"{abs(delay):.1f} dias {direction} vencer" if delay else "no prazo"
            reason = f"Entrega média ({scope}) {timing}, {deadline}. Pendências urgentes: {urgent}."
        items.append(dict(activity_id=a.id, title=a.title, risk=level, reason=reason))
    return dict(average_delay_days=average, delay_days_by_type=trends,
                backlog=pressure, items=items)
