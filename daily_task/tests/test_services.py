"""Integration tests for voice chime generation, Telegram/Email validation, and Scheduler dedup."""

from __future__ import annotations

import sys
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from unittest.mock import MagicMock

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from database import Database  # noqa: E402
from email_service import EmailService, is_blocked_host  # noqa: E402
from notification import NotificationService  # noqa: E402
from scheduler import ReminderScheduler  # noqa: E402
from task_manager import TaskManager  # noqa: E402
from telegram_service import TelegramService, validate_chat_id, validate_token  # noqa: E402
from voice_alert import contains_amharic, ensure_chime_wav  # noqa: E402


class TestServices(unittest.TestCase):
    def test_amharic_detection_and_wav_generation(self) -> None:
        self.assertTrue(contains_amharic("የምሳ ሰዓት ደርሷል።"))
        self.assertFalse(contains_amharic("It's lunchtime."))
        with tempfile.TemporaryDirectory() as tmpdir:
            wav_path = ensure_chime_wav(Path(tmpdir) / "chime.wav")
            self.assertTrue(wav_path.exists())
            self.assertGreater(wav_path.stat().st_size, 5000)

    def test_telegram_and_email_validation(self) -> None:
        self.assertTrue(validate_token("123456789:ABCdefGHIjklMNOpqrsTUVwxyz1234"))
        self.assertFalse(validate_token("bad-token"))
        self.assertTrue(validate_chat_id("987654321"))
        self.assertTrue(validate_chat_id("-100123456789"))
        self.assertFalse(validate_chat_id("@username_only"))

        self.assertTrue(is_blocked_host("localhost"))
        self.assertTrue(is_blocked_host("127.0.0.1"))
        self.assertFalse(is_blocked_host("smtp.gmail.com"))

        tg = TelegramService()
        ok, msg = tg.send_message("bad-token", "@user", "hello")
        self.assertFalse(ok)
        self.assertIn("Token", msg)

        em = EmailService()
        ok, msg = em.send_email("127.0.0.1", 587, True, "a@b.com", "pw", "c@d.com", "S", "B")
        self.assertFalse(ok)

    def test_scheduler_fires_once_and_prevents_duplicates(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            db = Database(Path(tmpdir) / "sched.db")
            tm = TaskManager(db)

            mock_voice = MagicMock()
            mock_voice.speak.return_value = (True, "mock-tts")
            mock_notifier = MagicMock(spec=NotificationService)
            mock_notifier.send.return_value = (True, "mock-local")
            mock_tg = MagicMock(spec=TelegramService)
            mock_em = MagicMock(spec=EmailService)

            scheduler = ReminderScheduler(
                db=db,
                task_manager=tm,
                voice_service=mock_voice,
                notification_service=mock_notifier,
                telegram_service=mock_tg,
                email_service=mock_em,
            )

            tm.create_task(
                title="የምሳ ሰዓት",
                due_date="2026-12-19",
                due_time="12:30",
                voice_enabled=True,
                notify_local=True,
            )

            # Before due time -> 0 triggers
            self.assertEqual(scheduler.run_once(now=datetime(2026, 12, 19, 12, 25)), 0)
            # At due time -> triggers once
            self.assertEqual(scheduler.run_once(now=datetime(2026, 12, 19, 12, 30)), 1)
            # Second tick same minute -> 0 duplicate triggers!
            self.assertEqual(scheduler.run_once(now=datetime(2026, 12, 19, 12, 30)), 0)
            self.assertEqual(mock_notifier.send.call_count, 1)
            self.assertEqual(mock_voice.speak.call_count, 1)

            logs = db.list_notifications()
            self.assertEqual(len(logs), 2)
            db.close()


if __name__ == "__main__":
    unittest.main()
