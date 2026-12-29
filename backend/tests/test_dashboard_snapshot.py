import asyncio
import unittest
from datetime import datetime, timedelta
from app.services.datetime_utils import utc_now_naive

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models import Activity, Course, Material, User
from app.routers.briefing import build_briefing_snapshot
from app.routers.dashboard import dashboard_snapshot
from app.services.scheduler import get_sync_status, mark_sync_queued


class DashboardSnapshotTests(unittest.TestCase):
    def setUp(self):
        engine = create_engine("sqlite:///:memory:")
        self.addCleanup(engine.dispose)
        Base.metadata.create_all(engine)
        self.db = sessionmaker(bind=engine)()
        self.user = User(id="u-dashboard", name="Maria Teste", email="maria@test", hashed_password="x")
        self.course = Course(id="c-dashboard", user_id=self.user.id, moodle_id=10, name="Algoritmos")
        self.db.add_all([self.user, self.course])
        self.db.flush()
        self.db.add_all([
            Activity(
                id="a-dashboard",
                user_id=self.user.id,
                course_id=self.course.id,
                moodle_id="100",
                title="Lista de árvores",
                status="pending",
                due_date=utc_now_naive() + timedelta(hours=2),
            ),
        ])
        self.db.commit()

    def tearDown(self):
        self.db.close()

    def test_briefing_snapshot_is_actionable_without_ai(self):
        result = build_briefing_snapshot(self.db, self.user)
        self.assertFalse(result["is_ai_generated"])
        self.assertEqual(result["metrics"]["courses"], 1)
        self.assertEqual(result["metrics"]["pending"], 1)
        self.assertEqual(result["metrics"]["due_24h"], 1)
        self.assertEqual(result["top_priority"]["id"], "a-dashboard")
        self.assertTrue(result["study_plan"])

    def test_dashboard_uses_one_local_snapshot(self):
        result = asyncio.run(dashboard_snapshot(current_user=self.user, db=self.db))
        self.assertEqual(result["briefing"]["top_priority"]["title"], "Lista de árvores")
        self.assertNotIn("today_schedule", result)
        self.assertEqual(result["courses"][0]["pending_activities"], 1)

    def latest(self):
        result = asyncio.run(dashboard_snapshot(current_user=self.user, db=self.db))
        return result["latest_activity"]

    def test_latest_opening_is_independent_of_urgency_and_study_notes_are_scoped(self):
        older = self.db.get(Activity, "a-dashboard")
        older.raw_data = {"opened_at": "2025-02-01T10:00:00Z"}
        self.db.add(Activity(
            id="latest", course_id=self.course.id, user_id=self.user.id, title="Grafos",
            status="submitted", description="<p>Compare a busca em largura e em profundidade.</p>",
            raw_data={"opened_at": "2025-03-01T10:00:00Z", "topic_name": "Busca", "topic_number": 3},
        ))
        for i, (uid, topic, active) in enumerate([
            ("outra", 3, True), (self.user.id, 2, True), (self.user.id, 3, False),
            (self.user.id, 3, True),
        ]):
            self.db.add(Material(
                user_id=uid, course_id=self.course.id, title=f"Aula {i}", topic_number=topic,
                is_active=active, topic_name="Busca", content_text=f"Leitura {i}.",
            ))
        self.db.commit()
        latest = self.latest()
        self.assertEqual(latest["id"], "latest")
        self.assertEqual(latest["course_name"], "Algoritmos")
        self.assertEqual(latest["description"], "Compare a busca em largura e em profundidade.")
        self.assertEqual(latest["topic"], "Busca")
        self.assertEqual(latest["reading"], {"title": "Aula 3", "excerpt": "Leitura 3."})
        self.assertNotIn("raw_data", latest)

    def test_attachment_and_nonempty_material_when_there_is_no_intro(self):
        activity = self.db.get(Activity, "a-dashboard")
        activity.raw_data = {"topic_number": 0, "content_text": "<p>Estude listas.</p>" + " exercícios" * 50}
        for kind, text in [("section_summary", ""), ("page", "Leia o capítulo 1.")]:
            self.db.add(Material(
                course_id=self.course.id, user_id=self.user.id, title=kind, topic_number=0,
                material_type=kind, content_text=text,
            ))
        self.db.commit()
        latest = self.latest()
        self.assertTrue(latest["description"].startswith("Estude listas."))
        self.assertLessEqual(len(latest["description"]), 320)
        self.assertEqual(latest["reading"]["excerpt"], "Leia o capítulo 1.")

    def test_latest_fallback_uses_first_observation_and_excludes_unavailable_items(self):
        old = self.db.get(Activity, "a-dashboard")
        old.first_seen = datetime(2025, 1, 1)
        self.db.add(Course(id="archived", user_id=self.user.id, name="Arquivo", moodle_id=11, is_active=False))
        for key, fields in [
            ("latest", {"first_seen": datetime(2025, 3, 1)}),
            ("hidden", {"raw_data": {"visible": 0}}),
            ("scheduled", {"raw_data": {"opened_at": "2099-01-01T00:00:00Z"}}),
            ("removed", {"removed_at": utc_now_naive()}),
            ("inactive", {"course_id": "archived"}),
            ("other", {"user_id": "outra"}),
        ]:
            defaults = dict(id=key, title=key, user_id=self.user.id, course_id=self.course.id, status="pending")
            self.db.add(Activity(**(defaults | fields)))
        self.db.commit()
        latest = self.latest()
        self.assertEqual(latest["id"], "latest")
        self.assertIsNone(latest["opened_at"])
        self.assertEqual(latest["first_seen"], "2025-03-01T00:00:00Z")
        self.assertIsNone(latest["reading"])
        self.course.is_active = False
        self.db.commit()
        self.assertIsNone(self.latest())

    def test_queued_sync_state_is_persistent(self):
        mark_sync_queued(self.db, self.user.id)
        status = get_sync_status(self.user.id, self.db)
        self.assertTrue(status["running"])
        self.assertEqual(status["phase"], "queued")


if __name__ == "__main__":
    unittest.main()
