"""Unit tests for DailyTask Pro SQLite3 schema, secret encryption, and duplicate prevention."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from database import Database  # noqa: E402


class TestDatabase(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmp.name) / "test_dailytask.db"
        self.db = Database(self.db_path)

    def tearDown(self) -> None:
        self.db.close()
        self.tmp.cleanup()

    def test_all_eight_tables_exist(self) -> None:
        rows = self.db.fetchall("SELECT name FROM sqlite_master WHERE type='table'")
        names = {r["name"] for r in rows}
        expected = {
            "users",
            "tasks",
            "task_schedules",
            "notes",
            "notification_history",
            "user_settings",
            "telegram_config",
            "email_config",
        }
        self.assertTrue(expected.issubset(names), f"Missing tables: {expected - names}")

    def test_secret_encryption_roundtrip(self) -> None:
        token = "123456789:ABCDefghIJKLmnopQRSTuvwxYZ12345"
        self.db.update_telegram_config(enabled=True, chat_id="987654321", bot_token=token)
        raw_row = self.db.fetchone("SELECT bot_token_enc FROM telegram_config WHERE id = 1")
        self.assertIsNotNone(raw_row)
        self.assertNotEqual(raw_row["bot_token_enc"], token)
        cfg = self.db.get_telegram_config(include_secret=True)
        self.assertEqual(cfg["bot_token"], token)
        self.assertTrue(cfg["token_configured"])

    def test_duplicate_notification_prevention(self) -> None:
        first = self.db.log_notification(
            task_id=None,
            task_title="Lunch",
            channel="local",
            status="sent",
            message="የምሳ ሰዓት ደርሷል",
            dispatch_key="task:1:2026-12-19T12:30:local",
        )
        second = self.db.log_notification(
            task_id=None,
            task_title="Lunch",
            channel="local",
            status="sent",
            message="የምሳ ሰዓት ደርሷል",
            dispatch_key="task:1:2026-12-19T12:30:local",
        )
        self.assertTrue(first)
        self.assertFalse(second)
        self.assertTrue(self.db.was_dispatched("task:1:2026-12-19T12:30:local"))


if __name__ == "__main__":
    unittest.main()
