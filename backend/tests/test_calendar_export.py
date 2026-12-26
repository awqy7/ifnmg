import unittest
from datetime import datetime
from types import SimpleNamespace
from unittest.mock import MagicMock

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.routers.activities import router, get_current_user, get_db
from app.services.calendar_export import calendar_export


def row(status="pending", due=datetime(2026, 12, 25, 23, 45)):
    return SimpleNamespace(id="a1", title="A,B;C\\D\r\n" + "á"*60, status=status,
                           due_date=due, url="https://example.org/?id=1&token=discard"), "Física"


class CalendarExportTests(unittest.TestCase):
    def test_calendar(self):
        raw = calendar_export([row(), row("submitted"), row(due=None)])
        self.assertTrue(raw.startswith("BEGIN:VCALENDAR\r\nVERSION:2.0"))
        self.assertTrue(raw.endswith("END:VCALENDAR\r\n"))
        self.assertNotIn("\n", raw.replace("\r\n", ""))
        self.assertTrue(all(len(line.encode()) <= 75 for line in raw.splitlines()))
        data = raw.replace("\r\n ", "")
        self.assertEqual(data.count("BEGIN:VEVENT"), 1)
        self.assertIn(r"SUMMARY:[Física] A\,B\;C\\D\n", data)
        self.assertNotIn("discard", data)
        self.assertIn("DTSTART:20261225T234500Z", data)
        self.assertIn("DTEND:20261226T001500Z", data)
        self.assertEqual(data.count("BEGIN:VALARM"), 2)
        self.assertEqual(data.count("ACTION:DISPLAY"), 2)
        self.assertIn("TRIGGER:-P1D", data)
        self.assertIn("TRIGGER:-PT6H", data)
        for result in (data, calendar_export([row("late")])):
            self.assertIn("UID:a1@ifnmg-assistente", result)

    def test_empty_calendar(self):
        self.assertTrue(calendar_export([]).endswith("CALSCALE:GREGORIAN\r\nEND:VCALENDAR\r\n"))

    def test_endpoint(self):
        app = FastAPI()
        app.include_router(router)
        db = MagicMock()
        db.query().options().join().filter().order_by.return_value = [row()]
        app.dependency_overrides[get_db] = lambda: db
        client = TestClient(app)
        path = "/api/activities/export.ics"
        self.assertEqual(client.get(path).status_code, 401)
        app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id="u1")
        response = client.get(path)
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.headers["content-type"].startswith("text/calendar"))
        self.assertIn("prazos-ifnmg.ics", response.headers["content-disposition"])
        self.assertIn("BEGIN:VEVENT", response.text)


if __name__ == "__main__":
    unittest.main()