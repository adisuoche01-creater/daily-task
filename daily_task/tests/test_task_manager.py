"""Unit tests for TaskManager CRUD, recurrence, overdue filters, notes, and analytics."""

from __future__ import annotations

import sys
import tempfile
import unittest
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from database import Database  # noqa: E402
from task_manager import TaskManager, advance_due_date  # noqa: E402


class TestTaskManager(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.db = Database(Path(self.tmp.name) / "test_tm.db")
        self.tm = TaskManager(self.db)

    def tearDown(self) -> None:
        self.db.close()
        self.tmp.cleanup()

    def test_crud_and_amharic_text(self) -> None:
        created = self.tm.create_task(
            title="የምሳ ሰዓት",
            description="እባክዎ ምሳ ይብሉ።",
            due_date="2026-12-20",
            due_time="12:30",
            priority="high",
            recurrence="daily",
        )
        self.assertEqual(created["title"], "የምሳ ሰዓት")
        self.assertEqual(created["priority"], "high")
        updated = self.tm.update_task(created["id"], title="የምሳ እረፍት", priority="medium")
        self.assertEqual(updated["title"], "የምሳ እረፍት")
        self.assertTrue(self.tm.delete_task(created["id"]))
        self.assertIsNone(self.tm.get_task(created["id"]))

    def test_recurrence_advances_on_complete(self) -> None:
        self.assertEqual(advance_due_date("2026-12-19", "daily"), "2026-12-20")
        self.assertEqual(advance_due_date("2026-12-19", "weekly"), "2026-12-26")
        self.assertEqual(advance_due_date("2026-01-31", "monthly"), "2026-02-28")

        task = self.tm.create_task(
            title="Daily Standup",
            due_date="2026-12-19",
            due_time="09:00",
            recurrence="daily",
        )
        self.tm.toggle_complete(task["id"])
        all_tasks = self.tm.list_tasks()
        self.assertEqual(len(all_tasks), 2)
        pending = [t for t in all_tasks if t["status"] == "pending"]
        self.assertEqual(pending[0]["due_date"], "2026-12-20")

    def test_filters_and_dashboard_report(self) -> None:
        now = datetime(2026, 12, 19, 10, 0)
        self.tm.create_task(title="Past Due", due_date="2026-12-19", due_time="08:00")
        self.tm.create_task(title="Later Today", due_date="2026-12-19", due_time="15:00")
        done = self.tm.create_task(title="Done Task", due_date="2026-12-19", due_time="07:00")
        self.tm.toggle_complete(done["id"])

        overdue = self.tm.list_tasks(filter_mode="overdue", now=now)
        upcoming = self.tm.list_tasks(filter_mode="upcoming", now=now)
        report = self.tm.get_dashboard_report(now=now)

        self.assertEqual(len(overdue), 1)
        self.assertEqual(overdue[0]["title"], "Past Due")
        self.assertEqual(len(upcoming), 1)
        self.assertEqual(report["total"], 3)
        self.assertEqual(report["completed"], 1)
        self.assertEqual(report["overdue"], 1)

    def test_notes_search_and_pin(self) -> None:
        n1 = self.tm.create_note(title="First", content="Meeting notes")
        n2 = self.tm.create_note(title="የሳምንት እቅድ", content="አማርኛ ማስታወሻ", pinned=True)
        listed = self.tm.list_notes()
        self.assertEqual(listed[0]["id"], n2["id"])
        found = self.tm.list_notes(search="አማርኛ")
        self.assertEqual(len(found), 1)
        self.assertTrue(self.tm.delete_note(n1["id"]))


if __name__ == "__main__":
    unittest.main()
