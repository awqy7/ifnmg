"""Snapshot agregado e rápido da página inicial."""
from fastapi import APIRouter, Depends
from sqlalchemy import String, cast, func, or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, Course, Activity, Material, Notification
from app.routers.auth import get_current_user
from app.routers.briefing import _load_context, build_briefing_snapshot
from app.services.datetime_utils import utc_iso, utc_now_naive
from app.services.moodle_webservice import clean_moodle_text

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


def _excerpt(value: str | None, limit: int) -> str:
    text = " ".join(clean_moodle_text(value).split())
    if len(text) <= limit:
        return text
    # Prefira uma frase completa se couber no espaço do resumo.
    end = max(text.rfind(mark, 0, limit) for mark in (". ", "? ", "! "))
    if end >= limit // 2:
        return text[:end + 1]
    return text[:limit - 1].rsplit(" ", 1)[0].rstrip(".,;") + "…"


def _latest_activity(db: Session, user_id: str) -> dict | None:
    # O coletor grava a abertura em UTC ISO. A primeira sincronização pode
    # importar um semestre inteiro de uma vez, por isso é apenas um desempate.
    opening = Activity.raw_data["opened_at"].as_string()
    visible = cast(Activity.raw_data["visible"].as_string(), String)
    row = db.query(Activity, Course.name).join(Course, Course.id == Activity.course_id).filter(
        Course.user_id == user_id, Course.is_active.is_(True),
        Activity.user_id == user_id, Activity.removed_at.is_(None),
        func.coalesce(visible, "1").notin_(["0", "false"]),
        or_(opening.is_(None), opening <= utc_iso(utc_now_naive().replace(microsecond=0))),
    ).order_by(
        opening.desc().nullslast(), Activity.first_seen.desc().nullslast(), Activity.id,
    ).first()
    if not row:
        return None

    activity, course = row
    source = activity.raw_data or {}
    topic = source.get("topic_name")
    number = source.get("topic_number")
    reading = None
    if topic or number is not None:
        # Uma disciplina pode ter duas seções com o mesmo título.
        materials = db.query(Material.title, Material.content_text).filter(
            Material.course_id == activity.course_id, Material.user_id == user_id,
            Material.is_active.is_(True),
        )
        if topic:
            materials = materials.filter(Material.topic_name == topic)
        if number is not None:
            materials = materials.filter(Material.topic_number == number)
        match = materials.order_by(
            (func.trim(func.coalesce(Material.content_text, "")) != "").desc(),
            (Material.material_type == "section_summary").desc().nullslast(),
            Material.created_at.desc(), Material.id,
        ).first()
        if match:
            reading = {"title": _excerpt(match.title, 130), "excerpt": _excerpt(match.content_text, 240)}

    return {
        "id": activity.id, "course_id": activity.course_id, "course_name": course,
        "title": activity.title, "type": activity.activity_type, "status": activity.status,
        "opened_at": source.get("opened_at"), "first_seen": utc_iso(activity.first_seen),
        "due_date": utc_iso(activity.due_date), "topic": _excerpt(topic, 130),
        "description": _excerpt(activity.description or source.get("content_text"), 320),
        "reading": reading,
    }


@router.get("")
async def dashboard_snapshot(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retorna tudo que a home precisa em uma viagem ao backend.

    A resposta sempre vem do banco local. Nenhuma chamada ao Moodle ou à IA é
    feita aqui, então a primeira pintura não depende da sincronização externa.
    """
    context = _load_context(db, current_user)
    briefing = build_briefing_snapshot(db, current_user, context=context)

    pending_counts = db.query(
        Activity.course_id.label("course_id"),
        func.count(Activity.id).label("pending_count"),
    ).filter(
        Activity.user_id == current_user.id,
        Activity.status.in_(["pending", "late"]),
    ).group_by(Activity.course_id).subquery()

    course_rows = db.query(
        Course,
        func.coalesce(pending_counts.c.pending_count, 0),
    ).outerjoin(
        pending_counts, pending_counts.c.course_id == Course.id,
    ).filter(
        Course.user_id == current_user.id,
        Course.is_active == True,
    ).order_by(Course.name).limit(12).all()

    courses = [
        {
            "id": course.id,
            "moodle_id": course.moodle_id,
            "name": course.name,
            "short_name": course.short_name or "",
            "teacher": course.teacher or "Docente IFNMG",
            "color": course.color or "#34d399",
            "progress": course.progress or 0,
            "pending_activities": int(pending_count or 0),
        }
        for course, pending_count in course_rows
    ]

    pending_activities = [
        {
            "id": item["id"],
            "course_id": item["course_id"],
            "course_name": item["course_name"],
            "title": item["title"],
            "type": item["type"],
            "due_date": item["due_date"],
            "status": item["status"],
        }
        for item in briefing["urgent_activities"]
    ]

    unread_count = db.query(func.count(Notification.id)).filter(
        Notification.user_id == current_user.id,
        Notification.is_read == False,
    ).scalar() or 0

    return {
        "latest_activity": _latest_activity(db, current_user.id),
        "briefing": briefing,
        "pending_activities": pending_activities,
        "courses": courses,
        "unread_notifications": int(unread_count),
        "last_sync": utc_iso(current_user.moodle_last_sync),
    }
