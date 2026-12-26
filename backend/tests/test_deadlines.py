import unittest
from datetime import timedelta
from unittest.mock import patch

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.models import Activity, Course, Notification, User
from app.routers.activities import list_activities
from app.services.datetime_utils import utc_now_naive
from app.services.scheduler import _upsert_activity, check_deadlines


class DeadlineTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(engine)
        self.addCleanup(engine.dispose)
        self.db = Session(engine)
        self.addCleanup(self.db.close)
        self.user = User(id="u", name="Aluno", email="a@example.com", hashed_password="x")
        self.course = Course(id="c", user_id="u", moodle_id=1, name="Curso")
        self.now = utc_now_naive()
        self.act = Activity(id="a", user_id="u", course_id="c", moodle_id="1",
                            title="A", status="pending", due_date=self.now + timedelta(days=1))
        self.db.add_all([self.user, self.course, self.act])
        self.db.commit()

    async def check(self, hours):
        with patch("app.services.scheduler.utc_now_naive", return_value=self.now + timedelta(hours=hours)):
            await check_deadlines(self.db, "u", self.user)

    async def test_windows_and_duplicate(self):
        await self.check(0)
        await self.check(18)
        self.assertEqual(self.db.query(Notification).count(), 2)
        self.assertTrue(self.act.notified_thresholds["6h"])
        self.act.notified_thresholds = {}
        await self.check(18)
        self.assertNotIn("6h", self.act.notified_thresholds)
        self.assertEqual(self.db.query(Notification).count(), 2)

    async def test_discovery_and_extension(self):
        self.act.due_date = self.now + timedelta(hours=5)
        await self.check(0)
        self.assertIn("6 horas", self.db.query(Notification).one().title)
        self.assertEqual(self.act.notified_thresholds["7d"], "skipped")
        for hours in (5, 6):
            await _upsert_activity(
                self.db, "u", self.course,
                {"moodle_id": "1", "title": "A", "files": [],
                 "due_date": (self.now + timedelta(hours=hours)).isoformat()},
                False, existing_activities={"1": self.act}, extraction_budget=[0])
            self.assertEqual(bool(self.act.notified_thresholds), hours == 5)
        await self.check(0)
        self.assertEqual(self.db.query(Notification).count(), 2)

    async def test_priority_before_limit(self):
        for i, state in enumerate(["closed", "manual_completed", "submitted", "late", "pending"]):
            self.db.add(Activity(id=str(i), user_id="u", course_id="c", moodle_id=str(10+i),
                                 title=str(i), status=state,
                                 due_date=None if i == 4 else self.now - timedelta(days=10-i)))
        self.db.commit()
        rows = await list_activities(limit=5, db=self.db, current_user=self.user)
        self.assertEqual([row["id"] for row in rows], ["3", "a", "4", "2", "1"])
