"""Cálculos puros com relógio UTC injetado."""
from collections import defaultdict
from datetime import UTC, datetime, time, timedelta
from statistics import mean

from app.services.datetime_utils import SAO_PAULO, to_utc_naive, utc_iso


def local_day(value):
    return to_utc_naive(value).replace(tzinfo=UTC).astimezone(SAO_PAULO).date()


def actionable(rows):
    return (a for a in rows if a.due_date and a.activity_type not in ("resource", "url", "page"))


def weekly_plan(activities, now):
    """Dois inícios por dia e duas sugestões de recuperação independentes."""
    now = to_utc_naive(now)
    today = local_day(now)
    days = [{"date": (today + timedelta(days=i)).isoformat(), "items": []}
            for i in range(7)]
    overflow = []
    conflicts = []
    overdue = []
    for a in sorted(actionable(activities), key=lambda a: (to_utc_naive(a.due_date), a.id)):
        due = to_utc_naive(a.due_date)
        if due <= now:
            overdue.append(a)
            continue
        contract = (a.contract if hasattr(a, "contract") else (a.raw_data or {}).get("contract")) or {}
        hours = {"leve": .5, "medio": 2, "pesado": 4}.get(contract.get("estimated_effort"))
        reason = "Esforço do contrato"
        if not hours:
            hours = {"quiz": 1, "forum": .5}.get(a.activity_type, 2)
            reason = "Estimativa pelo tipo"
        target = due - timedelta(hours=hours * 1.3)
        index = max(0, (local_day(target) - today).days)
        if index >= 7:
            continue
        slots = range(index, -1, -1)
        slot = next((i for i in slots if len(days[i]["items"]) < 2), None)
        if slot is None or now + timedelta(hours=hours) > due:
            conflicts.append(dict(activity_id=a.id, title=a.title,
                                  reason="Sem tempo ou vaga antes do prazo. Reorganize a agenda ou peça extensão."))
            overflow.append(a.id)
            continue
        start = max(now, target)
        if slot != index:
            date = today + timedelta(days=slot)
            start = max(now, to_utc_naive(datetime.combine(date, time(9), SAO_PAULO)))
            reason += ", dia original lotado"
        if start > target:
            reason += ", início ideal já comprometido"
        days[slot]["items"].append(dict(
            activity_id=a.id, title=a.title, course_name=a.course_name if hasattr(a, "course_name") else a.course.name,
            due=utc_iso(a.due_date), effort_hours=hours, start_by=utc_iso(start),
            reason=reason + " (folga prevista de 30%)"))
    backlog = []
    for a in reversed(overdue):
        item = dict(activity_id=a.id, title=a.title, due=utc_iso(a.due_date),
                    reason="Prazo vencido. Confirme se ainda é possível entregar.")
        conflicts.append(item)
        overflow.append(a.id)
        if len(backlog) < 2:
            backlog.append(item)
    return {"days": days, "conflicts": conflicts, "backlog": backlog,
            "summary": {"scheduled": sum(len(d["items"]) for d in days),
                        "unscheduled_ids": overflow}}


def risk_summary(activities, now):
    now = to_utc_naive(now)
    history = defaultdict(list)
    pending = []
    pressure = dict(overdue=0, within_3_days=0, within_7_days=0, later=0)
    for a in actionable(activities):
        due = to_utc_naive(a.due_date)
        if a.status == "submitted" and a.moodle_submission_at:
            history[a.activity_type or "outros"].append(
                (to_utc_naive(a.moodle_submission_at) - due).total_seconds() / 86400)
        elif a.status in ("pending", "late"):
            left = (due - now).total_seconds() / 86400
            pending.append((a, left))
            bucket = ("overdue" if left <= 0 else "within_3_days" if left <= 3
                      else "within_7_days" if left <= 7 else "later")
            pressure[bucket] += 1

    delays = [v for values in history.values() for v in values]
    average = mean(delays) if delays else None
    trends = {kind: mean(values) for kind, values in history.items() if len(values) >= 3}
    urgent = pressure["overdue"] + pressure["within_3_days"]
    items = []
    for a, left in pending:
        delay = trends.get(a.activity_type or "outros", average if len(delays) >= 3 else None)
        score = int(left <= 3) + int(urgent >= 3 and left <= 7) + int((delay or 0) > 0)
        level = "high" if left <= 0 or score >= 2 else "medium" if score else "low"
        deadline = "prazo vencido" if left <= 0 else f"vence em {left:.1f} dias"
        reason = f"{deadline}. Pendências urgentes: {urgent}."
        if delay is not None:
            scope = a.activity_type if a.activity_type in trends else "geral"
            direction = "após" if delay > 0 else "antes de"
            timing = f"{abs(delay):.1f} dias {direction} vencer" if delay else "no prazo"
            reason = f"Entrega média ({scope}) {timing}, {deadline}. Pendências urgentes: {urgent}."
        items.append(dict(activity_id=a.id, title=a.title, risk=level, reason=reason))
    return dict(average_delay_days=average, delay_days_by_type=trends,
                backlog=pressure, items=items)
