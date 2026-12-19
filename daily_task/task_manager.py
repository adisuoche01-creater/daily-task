"""Task, Schedule, Note, and Analytics manager for DailyTask Pro."""

from __future__ import annotations

import calendar
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

from database import Database, utc_now_iso

VALID_PRIORITIES = {"low", "medium", "high"}
VALID_RECURRENCES = {"none", "daily", "weekly", "monthly"}


def combine_datetime(due_date: str, due_time: str) -> datetime:
    """Parse YYYY-MM-DD and HH:MM into a local naive datetime."""
    return datetime.strptime(f"{due_date} {due_time}", "%Y-%m-%d %H:%M")


def advance_due_date(due_date: str, recurrence: str) -> Optional[str]:
    """Compute next occurrence date string for recurring tasks."""
    if recurrence == "none":
        return None
    dt = datetime.strptime(due_date, "%Y-%m-%d").date()
    if recurrence == "daily":
        nxt = dt + timedelta(days=1)
    elif recurrence == "weekly":
        nxt = dt + timedelta(days=7)
    elif recurrence == "monthly":
        month = dt.month + 1
        year = dt.year
        if month > 12:
            month = 1
            year += 1
        last_day = calendar.monthrange(year, month)[1]
        nxt = dt.replace(year=year, month=month, day=min(dt.day, last_day))
    else:
        return None
    return nxt.strftime("%Y-%m-%d")


class TaskManager:
    """High-level CRUD, recurrence, filter, notepad, and reporting service."""

    def __init__(self, db: Database) -> None:
        self.db = db

    def create_task(
        self,
        title: str,
        due_date: str,
        due_time: str,
        description: str = "",
        category: str = "Work",
        priority: str = "medium",
        recurrence: str = "none",
        remind_before_minutes: int = 0,
        voice_enabled: bool = True,
        notify_local: bool = True,
        notify_telegram: bool = False,
        notify_email: bool = False,
    ) -> Dict[str, Any]:
        clean_title = title.strip()
        if not clean_title:
            raise ValueError("Task title cannot be empty.")
        clean_priority = priority.lower()
        if clean_priority not in VALID_PRIORITIES:
            raise ValueError(f"Invalid priority: {priority}")
        clean_recur = recurrence.lower()
        if clean_recur not in VALID_RECURRENCES:
            raise ValueError(f"Invalid recurrence: {recurrence}")

        due_dt = combine_datetime(due_date, due_time)
        next_run = (due_dt - timedelta(minutes=max(0, int(remind_before_minutes)))).isoformat(
            timespec="seconds"
        )
        now = utc_now_iso()

        cur = self.db.execute(
            """
            INSERT INTO tasks (
                user_id, title, description, category, priority, status,
                due_date, due_time, voice_enabled, notify_local,
                notify_telegram, notify_email, created_at, updated_at
            ) VALUES (1, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                clean_title,
                description.strip(),
                category.strip() or "Work",
                clean_priority,
                due_date,
                due_time,
                1 if voice_enabled else 0,
                1 if notify_local else 0,
                1 if notify_telegram else 0,
                1 if notify_email else 0,
                now,
                now,
            ),
        )
        task_id = int(cur.lastrowid)
        self.db.execute(
            """
            INSERT INTO task_schedules (
                task_id, recurrence, remind_before_minutes, next_run_at,
                last_fired_key, enabled, updated_at
            ) VALUES (?, ?, ?, ?, NULL, 1, ?)
            """,
            (task_id, clean_recur, max(0, int(remind_before_minutes)), next_run, now),
        )
        return self.get_task(task_id)  # type: ignore[return-value]

    def get_task(self, task_id: int) -> Optional[Dict[str, Any]]:
        return self.db.fetchone(
            """
            SELECT t.*, s.recurrence, s.remind_before_minutes, s.next_run_at,
                   s.last_fired_key, s.enabled AS schedule_enabled
            FROM tasks t
            LEFT JOIN task_schedules s ON s.task_id = t.id
            WHERE t.id = ?
            """,
            (task_id,),
        )

    def update_task(self, task_id: int, **kwargs: Any) -> Optional[Dict[str, Any]]:
        existing = self.get_task(task_id)
        if not existing:
            return None

        title = str(kwargs.get("title", existing["title"])).strip()
        if not title:
            raise ValueError("Task title cannot be empty.")
        priority = str(kwargs.get("priority", existing["priority"])).lower()
        if priority not in VALID_PRIORITIES:
            raise ValueError(f"Invalid priority: {priority}")
        recurrence = str(kwargs.get("recurrence", existing.get("recurrence") or "none")).lower()
        if recurrence not in VALID_RECURRENCES:
            raise ValueError(f"Invalid recurrence: {recurrence}")

        due_date = str(kwargs.get("due_date", existing["due_date"]))
        due_time = str(kwargs.get("due_time", existing["due_time"]))
        remind_before = max(
            0, int(kwargs.get("remind_before_minutes", existing.get("remind_before_minutes") or 0))
        )
        due_dt = combine_datetime(due_date, due_time)
        next_run = (due_dt - timedelta(minutes=remind_before)).isoformat(timespec="seconds")

        schedule_changed = (
            due_date != existing["due_date"]
            or due_time != existing["due_time"]
            or remind_before != int(existing.get("remind_before_minutes") or 0)
        )
        now = utc_now_iso()

        self.db.execute(
            """
            UPDATE tasks SET
                title = ?, description = ?, category = ?, priority = ?,
                due_date = ?, due_time = ?, voice_enabled = ?,
                notify_local = ?, notify_telegram = ?, notify_email = ?,
                updated_at = ?
            WHERE id = ?
            """,
            (
                title,
                str(kwargs.get("description", existing["description"])).strip(),
                str(kwargs.get("category", existing["category"])).strip() or "Work",
                priority,
                due_date,
                due_time,
                1 if kwargs.get("voice_enabled", bool(existing["voice_enabled"])) else 0,
                1 if kwargs.get("notify_local", bool(existing["notify_local"])) else 0,
                1 if kwargs.get("notify_telegram", bool(existing["notify_telegram"])) else 0,
                1 if kwargs.get("notify_email", bool(existing["notify_email"])) else 0,
                now,
                task_id,
            ),
        )
        self.db.execute(
            """
            UPDATE task_schedules SET
                recurrence = ?, remind_before_minutes = ?, next_run_at = ?,
                last_fired_key = CASE WHEN ? THEN NULL ELSE last_fired_key END,
                updated_at = ?
            WHERE task_id = ?
            """,
            (recurrence, remind_before, next_run, 1 if schedule_changed else 0, now, task_id),
        )
        return self.get_task(task_id)

    def delete_task(self, task_id: int) -> bool:
        cur = self.db.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
        return cur.rowcount > 0

    def toggle_complete(self, task_id: int) -> Optional[Dict[str, Any]]:
        task = self.get_task(task_id)
        if not task:
            return None
        now = utc_now_iso()
        if task["status"] == "pending":
            self.db.execute(
                "UPDATE tasks SET status = 'completed', completed_at = ?, updated_at = ? WHERE id = ?",
                (now, now, task_id),
            )
            self.db.execute(
                "UPDATE task_schedules SET enabled = 0, updated_at = ? WHERE task_id = ?",
                (now, task_id),
            )
            recur = task.get("recurrence") or "none"
            next_date = advance_due_date(task["due_date"], recur)
            if next_date:
                self.create_task(
                    title=task["title"],
                    description=task["description"],
                    category=task["category"],
                    priority=task["priority"],
                    due_date=next_date,
                    due_time=task["due_time"],
                    recurrence=recur,
                    remind_before_minutes=int(task.get("remind_before_minutes") or 0),
                    voice_enabled=bool(task["voice_enabled"]),
                    notify_local=bool(task["notify_local"]),
                    notify_telegram=bool(task["notify_telegram"]),
                    notify_email=bool(task["notify_email"]),
                )
        else:
            self.db.execute(
                "UPDATE tasks SET status = 'pending', completed_at = NULL, updated_at = ? WHERE id = ?",
                (now, task_id),
            )
            self.db.execute(
                "UPDATE task_schedules SET enabled = 1, updated_at = ? WHERE task_id = ?",
                (now, task_id),
            )
        return self.get_task(task_id)

    def list_tasks(
        self,
        filter_mode: str = "all",
        search: str = "",
        now: Optional[datetime] = None,
    ) -> List[Dict[str, Any]]:
        ref = now or datetime.now()
        rows = self.db.fetchall(
            """
            SELECT t.*, s.recurrence, s.remind_before_minutes, s.next_run_at,
                   s.last_fired_key, s.enabled AS schedule_enabled
            FROM tasks t
            LEFT JOIN task_schedules s ON s.task_id = t.id
            ORDER BY t.status ASC, t.due_date ASC, t.due_time ASC, t.id DESC
            """
        )
        q = search.strip().lower()
        results: List[Dict[str, Any]] = []
        for task in rows:
            if q and q not in task["title"].lower() and q not in task["description"].lower():
                continue
            due_dt = combine_datetime(task["due_date"], task["due_time"])
            is_overdue = task["status"] == "pending" and due_dt < ref
            if filter_mode == "upcoming" and (task["status"] != "pending" or due_dt < ref):
                continue
            if filter_mode == "overdue" and not is_overdue:
                continue
            if filter_mode == "completed" and task["status"] != "completed":
                continue
            if filter_mode == "pending" and task["status"] != "pending":
                continue
            task["is_overdue"] = is_overdue
            results.append(task)
        return results

    def get_tasks_for_month(self, year: int, month: int) -> Dict[str, List[Dict[str, Any]]]:
        prefix = f"{year:04d}-{month:02d}-"
        rows = self.db.fetchall(
            """
            SELECT t.*, s.recurrence
            FROM tasks t
            LEFT JOIN task_schedules s ON s.task_id = t.id
            WHERE t.due_date LIKE ?
            ORDER BY t.due_date ASC, t.due_time ASC
            """,
            (prefix + "%",),
        )
        by_day: Dict[str, List[Dict[str, Any]]] = {}
        for row in rows:
            by_day.setdefault(row["due_date"], []).append(row)
        return by_day

    # ---------- ANALYTICS & REPORTS ----------

    def get_dashboard_report(self, now: Optional[datetime] = None) -> Dict[str, Any]:
        ref = now or datetime.now()
        today_str = ref.strftime("%Y-%m-%d")
        week_start = (ref - timedelta(days=ref.weekday())).date()
        week_end = week_start + timedelta(days=6)

        all_tasks = self.list_tasks(now=ref)
        total = len(all_tasks)
        completed = sum(1 for t in all_tasks if t["status"] == "completed")
        pending = sum(1 for t in all_tasks if t["status"] == "pending")
        overdue = sum(1 for t in all_tasks if t.get("is_overdue"))

        daily_tasks = [t for t in all_tasks if t["due_date"] == today_str]
        daily_completed = sum(1 for t in daily_tasks if t["status"] == "completed")

        weekly_tasks = []
        for t in all_tasks:
            t_date = datetime.strptime(t["due_date"], "%Y-%m-%d").date()
            if week_start <= t_date <= week_end:
                weekly_tasks.append(t)
        weekly_completed = sum(1 for t in weekly_tasks if t["status"] == "completed")

        return {
            "total": total,
            "completed": completed,
            "pending": pending,
            "overdue": overdue,
            "completion_rate": round((completed / total) * 100) if total else 0,
            "daily": {
                "date": today_str,
                "total": len(daily_tasks),
                "completed": daily_completed,
                "pending": len(daily_tasks) - daily_completed,
            },
            "weekly": {
                "start": week_start.strftime("%Y-%m-%d"),
                "end": week_end.strftime("%Y-%m-%d"),
                "total": len(weekly_tasks),
                "completed": weekly_completed,
                "pending": len(weekly_tasks) - weekly_completed,
            },
        }

    # ---------- NOTES ----------

    def create_note(self, title: str, content: str = "", pinned: bool = False) -> Dict[str, Any]:
        now = utc_now_iso()
        cur = self.db.execute(
            "INSERT INTO notes (user_id, title, content, pinned, created_at, updated_at) "
            "VALUES (1, ?, ?, ?, ?, ?)",
            (title.strip() or "Untitled Note", content, 1 if pinned else 0, now, now),
        )
        return self.get_note(int(cur.lastrowid))  # type: ignore[return-value]

    def get_note(self, note_id: int) -> Optional[Dict[str, Any]]:
        return self.db.fetchone("SELECT * FROM notes WHERE id = ?", (note_id,))

    def update_note(
        self,
        note_id: int,
        title: Optional[str] = None,
        content: Optional[str] = None,
        pinned: Optional[bool] = None,
    ) -> Optional[Dict[str, Any]]:
        existing = self.get_note(note_id)
        if not existing:
            return None
        self.db.execute(
            "UPDATE notes SET title = ?, content = ?, pinned = ?, updated_at = ? WHERE id = ?",
            (
                (title.strip() or "Untitled Note") if title is not None else existing["title"],
                content if content is not None else existing["content"],
                (1 if pinned else 0) if pinned is not None else int(existing["pinned"]),
                utc_now_iso(),
                note_id,
            ),
        )
        return self.get_note(note_id)

    def delete_note(self, note_id: int) -> bool:
        cur = self.db.execute("DELETE FROM notes WHERE id = ?", (note_id,))
        return cur.rowcount > 0

    def list_notes(self, search: str = "") -> List[Dict[str, Any]]:
        q = search.strip().lower()
        if q:
            like = f"%{q}%"
            return self.db.fetchall(
                "SELECT * FROM notes WHERE LOWER(title) LIKE ? OR LOWER(content) LIKE ? "
                "ORDER BY pinned DESC, updated_at DESC, id DESC",
                (like, like),
            )
        return self.db.fetchall(
            "SELECT * FROM notes ORDER BY pinned DESC, updated_at DESC, id DESC"
        )
