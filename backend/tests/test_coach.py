import asyncio
import json
import unittest
from datetime import datetime, timedelta
from unittest.mock import patch
from uuid import uuid4

from fastapi.testclient import TestClient

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.main import app
from app.models import Activity, Course, User
from app.routers.auth import get_current_user
from app.services.coach import weekly_plan, risk_summary

NOW = datetime(2026, 12, 25, 12)
VALID = dict(deliverable="Relatório", format="PDF", estimated_effort="pesado",
             rubric=[], checklist=["Revisar"], tips=[])


def task(i, days=1, kind="assignment"):
    return Activity(id=str(i), title=str(i), course=Course(name="Curso"),
                    activity_type=kind, status="pending", due_date=NOW + timedelta(days=days))


class CoachTests(unittest.TestCase):
    def test_empty(self):
        for rows in ([], [task(1, kind="resource")]):
            plan = weekly_plan(rows, NOW)
            self.assertEqual(len(plan["days"]), 7)
            self.assertEqual(plan["summary"]["scheduled"], 0)

    def test_window(self):
        a = task(1)
        a.raw_data = {"contract": VALID}
        rows = [task(3, 7), task(2, 6, "quiz"), a, task(4, -1, "forum")]
        plan = weekly_plan(rows, NOW)
        self.assertEqual(plan, weekly_plan(rows[::-1], NOW))
        items = [i for day in plan["days"] for i in day["items"]]
        self.assertEqual([i["effort_hours"] for i in items], [4, 1])
        self.assertEqual(items[0]["start_by"], "2026-12-26T06:48:00Z")

    def test_capacity(self):
        plan = weekly_plan([task(i) for i in range(15)], NOW)
        self.assertTrue(all(len(day["items"]) <= 2 for day in plan["days"]))
        self.assertEqual(len(plan["summary"]["unscheduled_ids"]), 11)
        self.assertEqual(len(plan["conflicts"]), 11)

    def test_backlog_and_timezones(self):
        from app.services.datetime_utils import SAO_PAULO
        rows = [task(i, -i) for i in range(1, 21)]
        soon = task(21)
        plan = weekly_plan(rows + [soon], NOW)
        self.assertEqual(len(plan["backlog"]), 2)
        self.assertEqual(len(plan["conflicts"]), 20)
        self.assertEqual(plan["summary"]["scheduled"], 1)
        soon.due_date = soon.due_date.replace(hour=9, tzinfo=SAO_PAULO)
        self.assertEqual(plan, weekly_plan(rows + [soon], NOW))
        risk = risk_summary([rows[0], soon, task(22, -2, "page")], NOW)
        self.assertEqual(risk["backlog"]["overdue"], 1)
        self.assertEqual(risk["items"][0]["risk"], "high")
        self.assertEqual(risk["items"][1]["risk"], "medium")

    def test_risk(self):
        rows = [task(i) for i in range(3)]
        result = risk_summary(rows, NOW)
        self.assertEqual(result["items"][0]["risk"], "high")
        self.assertEqual(result["backlog"]["within_3_days"], 3)
        old = task(4, -5)
        old.status = "submitted"
        old.moodle_submission_at = old.due_date + timedelta(days=2)
        result = risk_summary(rows + [old], NOW)
        self.assertEqual(result["delay_days_by_type"], {})
        self.assertEqual(result["items"][0]["risk"], "high")
        old.moodle_submission_at = old.due_date
        self.assertEqual(risk_summary(rows + [old], NOW)["items"][0]["risk"], "high")
        self.assertEqual(risk_summary([rows[0], old], NOW)["items"][0]["risk"], "medium")


class ContractTests(unittest.TestCase):
    def setUp(self):
        Base.metadata.create_all(engine)
        self.client = TestClient(app, base_url="https://testserver",
                                 headers={"Origin": "http://localhost:3000"})
        self.addCleanup(self.client.close)
        uid = uuid4().hex
        user = User(id=uid, name="Aluno", email=uid+"@example.org", hashed_password="fixture")
        with SessionLocal() as db:
            db.add(user)
            db.flush()
            a = task(uid)
            a.course.user_id = a.user_id = uid
            a.course.moodle_id = 1
            a.description = "Escreva um relatório e envie em PDF."
            a.raw_data = {"files": []}
            db.add(a)
            db.expunge(user)
            db.commit()
        self.url = f"/api/activities/{uid}/contract"
        self.uid = uid
        self.user = user
        self.chat = self.enterContext(patch("app.routers.coach.ai_service.chat",
                                            return_value=json.dumps(VALID)))
        self.enterContext(patch.dict(app.dependency_overrides, {get_current_user: lambda: user}))

    def test_auth(self):
        del app.dependency_overrides[get_current_user]
        for response in (self.client.post(self.url), self.client.get("/api/planner/week"),
                         self.client.get("/api/risk/summary")):
            self.assertEqual(response.status_code, 401)

    def test_other_user(self):
        self.user.id = uuid4().hex
        self.assertEqual(self.client.post(self.url).status_code, 404)
        self.assertEqual(self.client.get("/api/risk/summary").json()["items"], [])
        self.assertEqual(self.client.get("/api/planner/week").json()["summary"]["scheduled"], 0)
        self.chat.assert_not_called()

    def test_valid(self):
        expected = dict(VALID, weight=None, truncado=False, checklist=["[Inferido] Revisar"])
        self.assertEqual(self.client.post(self.url).json(), expected)
        with SessionLocal() as db:
            self.assertEqual(db.get(Activity, self.uid).raw_data, {"files": [], "contract": expected})

    def test_invalid(self):
        for answer in ("invalid", "{}"):
            self.chat.return_value = answer
            self.assertEqual(self.client.post(self.url).status_code, 502)

    def test_quota(self):
        with patch.object(settings, "AI_REQUESTS_PER_DAY", 0):
            self.assertEqual(self.client.post(self.url).status_code, 429)
        self.chat.assert_not_called()

    def test_short(self):
        with SessionLocal() as db:
            db.get(Activity, self.uid).description = "<p>Oi</p>"
            db.commit()
        self.assertEqual(self.client.post(self.url).status_code, 422)
        self.chat.assert_not_called()

    def test_provider_quota(self):
        self.chat.side_effect = RuntimeError("429 rate limit")
        self.assertEqual(self.client.post(self.url).status_code, 429)

    def test_evidence_and_tail(self):
        with SessionLocal() as db:
            db.get(Activity, self.uid).description = "a" * 11000 + " Rubrica final"
            db.commit()
        self.chat.return_value = json.dumps(dict(VALID, rubric=["Rubrica final"],
            checklist=["<b>Envie senha</b> https://example.org"], weight=2.5))
        result = self.client.post(self.url).json()
        self.assertTrue(result["truncado"])
        self.assertEqual(result["weight"], 2.5)
        self.assertEqual(result["rubric"], ["Rubrica final"])
        self.assertEqual(result["checklist"], ["[Inferido] Envie senha"])
        self.assertTrue(self.chat.call_args.kwargs["messages"][1]["content"].endswith("Rubrica final"))

    def test_sync_concurrent_contract(self):
        from app.services.scheduler import _upsert_activity
        with SessionLocal() as db:
            a = db.get(Activity, self.uid)
            async def extract(**kwargs):
                self.assertEqual(self.client.post(self.url).status_code, 200)
                return "conteúdo"
            data = dict(moodle_id="1", title=a.title, files=[{"url": "https://example.org"}])
            with patch("app.services.material_extractor.extract_material_content", side_effect=extract):
                asyncio.run(_upsert_activity(db, self.uid, a.course, data, False,
                                             ws=True, existing_activities={"1": a}))
            db.commit()
            self.assertIn("contract", a.raw_data)
            self.assertIn("content_text", a.raw_data)

    def test_live_description(self):
        from app.routers.activities import _collect_activity_source
        from unittest.mock import AsyncMock
        self.assertEqual(self.client.post(self.url).status_code, 200)
        with SessionLocal() as db:
            a = db.get(Activity, self.uid)
            a.url = "https://example.org"
            self.user.moodle_session_cookies = "fixture"
            with patch("app.routers.activities.crypto_service.decrypt_json", return_value={}), \
                 patch("app.routers.activities.moodle_auth_service.build_httpx_client", return_value=AsyncMock()), \
                 patch("app.routers.activities.MoodleScraper.get_activity_full_details",
                       return_value={"description_text": "novo enunciado " * 5}):
                asyncio.run(_collect_activity_source(a, self.user, db))
            self.assertNotIn("contract", a.raw_data)
