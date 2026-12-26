"""Atualizações do enunciado na transação do chamador."""
from app.models import Activity


def lock_sqlite(db, activity_id):
    # SQLite ignora FOR UPDATE. Reserve a escrita antes de ler o JSON.
    if db.get_bind().dialect.name == "sqlite":
        db.query(Activity).filter(Activity.id == activity_id).update(
            {Activity.raw_data: Activity.raw_data}, synchronize_session=False)


def refresh_source(db, activity):
    db.flush([activity])
    lock_sqlite(db, activity.id)
    db.refresh(activity, ["description", "raw_data"], with_for_update=True)
    return dict(activity.raw_data or {})


def save_source(activity, description, data):
    if description != activity.description:
        data.pop("contract", None)
        activity.description = description
    activity.raw_data = data
