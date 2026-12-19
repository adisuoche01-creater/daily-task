"""APScheduler background reminder engine with ironclad duplicate prevention."""

from __future__ import annotations

import threading
from datetime import datetime, timedelta
from typing import Any, Callable, Dict, Optional

from database import Database, utc_now_iso
from email_service import EmailService
from modules.i18n import tr
from notification import NotificationService
from task_manager import TaskManager, advance_due_date, combine_datetime
from telegram_service import TelegramService
from voice_alert import VoiceAlertService

try:
    from apscheduler.schedulers.background import BackgroundScheduler  # type: ignore

    _HAS_APSCHEDULER = True
except ImportError:
    BackgroundScheduler = None  # type: ignore
    _HAS_APSCHEDULER = False


class ReminderScheduler:
    """Monitors due tasks and fires Local, Voice, Telegram, and Email reminders once per occurrence."""

    def __init__(
        self,
        db: Database,
        task_manager: TaskManager,
        voice_service: VoiceAlertService,
        notification_service: NotificationService,
        telegram_service: TelegramService,
        email_service: EmailService,
        on_after_dispatch: Optional[Callable[[], None]] = None,
    ) -> None:
        self.db = db
        self.tasks = task_manager
        self.voice = voice_service
        self.notifier = notification_service
        self.telegram = telegram_service
        self.email = email_service
        self.on_after_dispatch = on_after_dispatch
        self._lock = threading.Lock()
        self._scheduler = BackgroundScheduler() if _HAS_APSCHEDULER else None
        self._fallback_stop = threading.Event()
        self._fallback_thread: Optional[threading.Thread] = None

    def start(self, interval_seconds: int = 15) -> None:
        if self._scheduler is not None:
            if not self._scheduler.running:
                self._scheduler.add_job(
                    self.run_once,
                    trigger="interval",
                    seconds=interval_seconds,
                    id="dailytask_due_check",
                    replace_existing=True,
                    max_instances=1,
                    coalesce=True,
                )
                self._scheduler.start()
            return

        # Fallback thread loop when APScheduler is not yet installed
        if self._fallback_thread and self._fallback_thread.is_alive():
            return
        self._fallback_stop.clear()

        def _loop() -> None:
            while not self._fallback_stop.wait(interval_seconds):
                self.run_once()

        self._fallback_thread = threading.Thread(target=_loop, daemon=True)
        self._fallback_thread.start()

    def stop(self) -> None:
        if self._scheduler is not None and self._scheduler.running:
            self._scheduler.shutdown(wait=False)
        self._fallback_stop.set()

    def build_dispatch_key(self, task_id: int, due_date: str, due_time: str, channel: str) -> str:
        """Deterministic key ensuring one alert per task + scheduled slot + channel."""
        return f"task:{task_id}:{due_date}T{due_time}:{channel}"

    def run_once(self, now: Optional[datetime] = None) -> int:
        """Evaluate all enabled pending schedules and dispatch due alerts once.

        Returns the number of tasks triggered during this cycle.
        """
        if not self._lock.acquire(blocking=False):
            return 0
        triggered_count = 0
        try:
            ref = now or datetime.now()
            rows = self.db.fetchall(
                """
                SELECT t.*, s.recurrence, s.remind_before_minutes, s.next_run_at, s.last_fired_key
                FROM tasks t
                INNER JOIN task_schedules s ON s.task_id = t.id
                WHERE t.status = 'pending' AND s.enabled = 1
                """
            )
            for task in rows:
                due_dt = combine_datetime(task["due_date"], task["due_time"])
                remind_min = max(0, int(task.get("remind_before_minutes") or 0))
                trigger_at = due_dt - timedelta(minutes=remind_min)
                # Ignore alerts older than 12 hours to avoid flooding on startup
                if ref < trigger_at or (ref - due_dt) > timedelta(hours=12):
                    continue

                slot_key = f"task:{task['id']}:{task['due_date']}T{task['due_time']}"
                if task.get("last_fired_key") == slot_key:
                    continue

                self.dispatch_task(task, slot_key=slot_key)
                self._advance_or_mark_fired(task, slot_key)
                triggered_count += 1

            if triggered_count > 0 and self.on_after_dispatch:
                self.on_after_dispatch()
        finally:
            self._lock.release()
        return triggered_count

    def dispatch_task(self, task: Dict[str, Any], slot_key: str) -> Dict[str, Any]:
        settings = self.db.get_settings()
        lang = settings.get("language", "am")
        gender = settings.get("voice_gender", "female")
        message = tr(lang, "voice_reminder_tpl", title=task["title"], time=task["due_time"])
        if task.get("description"):
            message = f"{message} — {task['description']}"

        outcomes: Dict[str, str] = {}

        # 1. Local Notification
        if task.get("notify_local"):
            d_key = f"{slot_key}:local"
            if not self.db.was_dispatched(d_key):
                ok, detail = self.notifier.send(f"DailyTask Pro · {task['title']}", message)
                self.db.log_notification(
                    task_id=task["id"],
                    task_title=task["title"],
                    channel="local",
                    status="sent" if ok else "failed",
                    message=message,
                    error_detail=None if ok else detail,
                    dispatch_key=d_key,
                )
                outcomes["local"] = "sent" if ok else detail

        # 2. Voice Alert + Sound Chime
        if task.get("voice_enabled") and settings.get("voice_enabled", 1):
            d_key = f"{slot_key}:voice"
            if not self.db.was_dispatched(d_key):
                play_chime = bool(settings.get("sound_enabled", 1))
                ok, info = self.voice.speak(
                    message, lang=lang, gender=gender, play_chime_first=play_chime
                )
                self.db.log_notification(
                    task_id=task["id"],
                    task_title=task["title"],
                    channel="voice",
                    status="sent" if ok else "failed",
                    message=message,
                    error_detail=None if ok else info,
                    dispatch_key=d_key,
                )
                outcomes["voice"] = info

        # 3. Telegram Notification
        if task.get("notify_telegram"):
            d_key = f"{slot_key}:telegram"
            if not self.db.was_dispatched(d_key):
                tg = self.db.get_telegram_config(include_secret=True)
                if not tg["enabled"]:
                    self.db.log_notification(
                        task_id=task["id"],
                        task_title=task["title"],
                        channel="telegram",
                        status="skipped",
                        message=message,
                        error_detail="Telegram integration disabled in Settings.",
                        dispatch_key=d_key,
                    )
                    outcomes["telegram"] = "skipped"
                else:
                    ok, detail = self.telegram.send_message(
                        tg.get("bot_token", ""),
                        tg.get("chat_id", ""),
                        f"DailyTask Pro\n{message}",
                    )
                    self.db.log_notification(
                        task_id=task["id"],
                        task_title=task["title"],
                        channel="telegram",
                        status="sent" if ok else "failed",
                        message=message,
                        error_detail=None if ok else detail,
                        dispatch_key=d_key,
                    )
                    outcomes["telegram"] = "sent" if ok else detail

        # 4. Email Notification
        if task.get("notify_email"):
            d_key = f"{slot_key}:email"
            if not self.db.was_dispatched(d_key):
                ec = self.db.get_email_config(include_secret=True)
                if not ec["enabled"]:
                    self.db.log_notification(
                        task_id=task["id"],
                        task_title=task["title"],
                        channel="email",
                        status="skipped",
                        message=message,
                        error_detail="Email SMTP integration disabled in Settings.",
                        dispatch_key=d_key,
                    )
                    outcomes["email"] = "skipped"
                else:
                    ok, detail = self.email.send_email(
                        smtp_host=ec["smtp_host"],
                        smtp_port=ec["smtp_port"],
                        use_tls=ec["use_tls"],
                        sender_email=ec["sender_email"],
                        smtp_password=ec.get("smtp_password", ""),
                        recipient_email=ec["recipient_email"] or ec["sender_email"],
                        subject=f"DailyTask Pro Reminder: {task['title']}",
                        body=f"{message}\n\n— Sent automatically by DailyTask Pro",
                    )
                    self.db.log_notification(
                        task_id=task["id"],
                        task_title=task["title"],
                        channel="email",
                        status="sent" if ok else "failed",
                        message=message,
                        error_detail=None if ok else detail,
                        dispatch_key=d_key,
                    )
                    outcomes["email"] = "sent" if ok else detail

        return outcomes

    def _advance_or_mark_fired(self, task: Dict[str, Any], slot_key: str) -> None:
        now = utc_now_iso()
        recur = task.get("recurrence") or "none"
        self.db.execute(
            "UPDATE task_schedules SET last_fired_key = ?, updated_at = ? WHERE task_id = ?",
            (slot_key, now, task["id"]),
        )
        # If recurring, schedule next occurrence cleanly
        next_date = advance_due_date(task["due_date"], recur)
        if next_date:
            self.tasks.update_task(
                task["id"],
                due_date=next_date,
                due_time=task["due_time"],
                recurrence=recur,
            )
