import importlib
import unittest
from datetime import timedelta
from unittest.mock import patch

from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import create_engine, inspect
from sqlalchemy.orm import Session

from app.database import Base
from app.models import User
from app.routers import coach
from tests.test_coach import NOW, VALID, task


class PerformanceTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        self.addCleanup(self.engine.dispose)
        Base.metadata.create_all(self.engine)

    def test_indexes(self):
        migration = importlib.import_module("migrations.versions.20261226_activity_indexes")
        with self.engine.begin() as conn, Operations.context(MigrationContext.configure(conn)):
            initial = inspect(conn).get_indexes("activities")
            migration.upgrade()
            migration.upgrade()
            columns = [i["column_names"] for i in inspect(conn).get_indexes("activities")]
            self.assertIn(["user_id", "due_date"], columns)
            self.assertIn(["user_id", "moodle_id"], columns)
            migration.downgrade()
            self.assertEqual(initial, inspect(conn).get_indexes("activities"))

    @patch("app.routers.coach.utc_now_naive", return_value=NOW)
    def test_projection_matches_full_rows(self, clock):
        with Session(self.engine) as db:
            user = User(id="a", name="Aluno", email="a@example.org", hashed_password="fixture")
            rows = [task(i, d) for i, d in enumerate([-9, 1, 1, 7, 7, 30, -2, -1, -1])]
            for i, row in enumerate(rows):
                row.user_id = row.course.user_id = user.id
                row.course.moodle_id = i
                row.raw_data = {"contract": VALID, "extra": "ignored"}
                if i >= 6:
                    row.status = "submitted"
                    row.moodle_submission_at = row.due_date + timedelta(days=1)
            rows[3].due_date = rows[3].due_date.replace(hour=8, minute=11)
            rows[4].due_date = rows[3].due_date + timedelta(minutes=1)
            rows[0].status = "late"
            db.add_all([user, *reversed(rows)])
            db.flush()
            expected = coach.weekly_plan(rows[:6], NOW)
            self.assertEqual(coach.week(user, db), expected)
            self.assertEqual(coach.risk(user, db), coach.risk_summary(rows, NOW))
