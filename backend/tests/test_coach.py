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
        self.assertEqual([i["effort_hours"] for i in items], [.5, 4, 1])
        self.assertEqual(items[1]["start_by"], "2026-12-26T06:48:00Z")

    def test_capacity(self):
        plan = weekly_plan([task(i) for i in range(15)], NOW)
        self.assertTrue(all(len(day["items"]) == 2 for day in plan["days"]))
        self.assertEqual(len(plan["summary"]["unscheduled_ids"]), 1)

    def test_risk(self):
        rows = [task(i) for i in range(3)]
        result = risk_summary(rows, NOW)
        self.assertEqual(result["items"][0]["reason"], "sem histórico suficiente")
        self.assertEqual(result["backlog"]["within_3_days"], 3)
        old = task(4, -5)
        old.status = "submitted"
        old.moodle_submission_at = old.due_date + timedelta(days=2)
        result = risk_summary(rows + [old], NOW)
        self.assertEqual(result["delay_days_by_type"], {"assignment": 2})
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
        self.assertEqual(self.client.post(self.url).json(), VALID)
        with SessionLocal() as db:
            self.assertEqual(db.get(Activity, self.uid).raw_data, {"files": [], "contract": VALID})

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
