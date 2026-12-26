"""Run from backend root with python scripts/perf_harness.py."""
import os
import secrets
import sys
from datetime import datetime, timedelta
from pathlib import Path
from statistics import median
from tempfile import TemporaryDirectory
from time import perf_counter
from unittest.mock import patch

from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from sqlalchemy import event

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
NOW = datetime(2026, 12, 26, 12)


def measure():
    from app.database import create_tables, engine, SessionLocal
    from app.main import app
    from app.models import Activity, Course, User
    from app.routers.auth import get_current_user

    create_tables()
    user = User(id="student", name="Aluno", email="student@example.org", hashed_password="fixture")
    with SessionLocal() as db:
        db.add(user)
        db.flush()
        db.expunge(user)
        course = Course(id="course", name="Curso", moodle_id=1, user_id=user.id)
        db.add(course)
        for i in range(500):
            due = NOW + timedelta(days=i % 43 - 10)
            status = ("pending", "submitted", "late", "closed", "pending")[i % 5]
            data = {"metadata": "x" * 4096}
            if i % 3 == 0:
                data["contract"] = {"estimated_effort": "pesado"}
            db.add(Activity(id=str(i), user_id=user.id, course=course, moodle_id=i+1,
                            title=f"Tarefa {i}", description="Texto " * 200, raw_data=data,
                            due_date=due, status=status, activity_type="assign",
                            moodle_submission_at=due + timedelta(days=i % 4)
                            if status == "submitted" else None))
        db.commit()

    queries = []

    @event.listens_for(engine, "before_cursor_execute")
    def record(conn, cursor, statement, params, context, many):
        queries.append((statement, params))

    app.dependency_overrides[get_current_user] = lambda: user
    client = TestClient(app, base_url="https://testserver")
    with patch("app.routers.coach.utc_now_naive", return_value=NOW):
        for path in ("activities?limit=200", "planner/week", "risk/summary", "activities/export.ics"):
            times = []
            for _ in range(32):
                queries.clear()
                start = perf_counter()
                response = client.get("/api/" + path)
                times.append((perf_counter() - start) * 1000)
                response.raise_for_status()
            samples = sorted(times[2:])
            print(path, round(median(samples), 2), round(samples[28], 2),
                  len(response.content), len(queries))
            with engine.connect() as conn:
                for sql, params in queries.copy():
                    for row in conn.exec_driver_sql("EXPLAIN QUERY PLAN " + sql, params):
                        print(row[-1])
    client.close()
    engine.dispose()


if __name__ == "__main__":
    with TemporaryDirectory(dir=ROOT) as folder:
        os.environ.update(DATABASE_URL=f"sqlite:///{folder}/perf.db", SECRET_KEY=secrets.token_hex(32),
                          ENCRYPTION_KEY=Fernet.generate_key().decode())
        measure()
