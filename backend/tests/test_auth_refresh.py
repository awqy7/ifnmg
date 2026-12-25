import unittest
from unittest.mock import patch
from uuid import uuid4

import jwt
from fastapi.testclient import TestClient

from app.config import settings
from app.database import Base, engine
from app.main import app
from app.routers import auth


class RefreshTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        Base.metadata.create_all(engine)

    def setUp(self):
        self.client = TestClient(app, base_url="https://testserver",
                                 headers={"Origin": "http://localhost:3000"})
        self.addCleanup(self.client.close)
        self.enterContext(patch.object(auth, "login_attempts", {}))
        self.enterContext(patch.object(auth, "hash_password", return_value="fixture"))
        self.enterContext(patch.object(auth, "get_sync_status", return_value={"running": True}))
        self.enterContext(patch.object(auth.moodle_auth_service, "login",
                                       return_value={"moodle_token": "fixture"}))
        login = self.client.post("/api/auth/moodle-login", json={
            "username": uuid4().hex, "password": "fixture",
        })
        self.assertEqual(login.status_code, 200)
        self.assertEqual(set(login.json()), {"user"})
        self.user_id = login.json()["user"]["id"]
        self.access = login.cookies["ifnmg_token"]
        self.refresh = login.cookies["ifnmg_refresh"]

    def renew(self, token):
        return self.client.post("/api/auth/refresh", headers={"Authorization": f"Bearer {token}"})

    def test_cookie_and_bearer(self):
        del self.client.cookies["ifnmg_token"]
        result = self.client.post("/api/auth/refresh")
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.cookies["ifnmg_token"], result.json()["access_jwt"])
        self.client.cookies.clear()
        result = self.renew(self.refresh)
        self.assertEqual(result.status_code, 200)
        access = result.json()["access_jwt"]
        self.assertNotEqual(access, self.access)
        self.client.cookies.clear()
        me = self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {access}"})
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["id"], self.user_id)

    def test_logout_revokes_refresh(self):
        self.assertEqual(self.client.post("/api/auth/logout").status_code, 200)
        self.assertNotIn("ifnmg_refresh", self.client.cookies)
        self.assertNotIn("ifnmg_token", self.client.cookies)
        self.assertEqual(self.renew(self.refresh).status_code, 401)

    def test_invalid_refresh(self):
        claims = jwt.decode(self.refresh, settings.SECRET_KEY, algorithms=[auth.ALGORITHM],
                            audience="refresh")
        for change in ({"aud": "other"}, {"exp": 1}, {"sv": None}):
            invalid = jwt.encode({**claims, **change}, settings.SECRET_KEY, algorithm=auth.ALGORITHM)
            self.assertEqual(self.renew(invalid).status_code, 401)
        for token in ("invalid", self.access):
            self.assertEqual(self.renew(token).status_code, 401)

    def test_rate_limit(self):
        for _ in range(30):
            self.assertEqual(self.renew("invalid").status_code, 401)
        self.assertEqual(self.renew(self.refresh).status_code, 429)
