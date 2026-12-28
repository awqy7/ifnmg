"""O retorno de salvar precisa coincidir com o que uma nova sessão recupera."""

import unittest

from app.database import Base
from app.models import User
from app.routers.notifications import (
    NotificationSettingsBody,
    get_notification_settings,
    update_notification_settings,
)
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker


class NotificationPreferencesTests(unittest.IsolatedAsyncioTestCase):
    async def test_partial_update_persists_without_losing_other_settings(self):
        engine = create_engine("sqlite:///:memory:")
        self.addCleanup(engine.dispose)
        Base.metadata.create_all(engine)
        session = sessionmaker(bind=engine)
        with session.begin() as db:
            db.add(
                User(
                    id="student",
                    name="Teste",
                    email="teste@example.invalid",
                    hashed_password="fixture",
                )
            )

        with session() as db:
            student = db.get(User, "student")
            original = dict(student.notification_settings)
            update = NotificationSettingsBody(new_activity=False, quiet_start="21:30")
            result = await update_notification_settings(update, student, db)

        with session() as db:
            saved = await get_notification_settings(db.get(User, "student"))
            self.assertEqual(
                saved, {**original, "new_activity": False, "quiet_start": "21:30"}
            )
            self.assertEqual(result["settings"], saved)

    def test_quiet_time_uses_canonical_clock_format(self):
        self.assertEqual(NotificationSettingsBody(quiet_end="7:00").quiet_end, "07:00")
        for value in ("", "24:00", "12:60", "início"):
            with self.subTest(value=value), self.assertRaises(ValidationError):
                NotificationSettingsBody(quiet_start=value)
