"""SQLite3 database layer for DailyTask Pro.

Stores all 8 required entities:
1. users                (User Information)
2. tasks                (Tasks)
3. task_schedules       (Task Schedules & Recurrence)
4. notes                (Daily Notepad)
5. notification_history (Notification History + UNIQUE dispatch_key duplicate prevention)
6. user_settings        (Language, Theme, Voice preferences)
7. telegram_config      (Encrypted Bot Token & Chat ID)
8. email_config         (SMTP configuration & encrypted Password)
"""

from __future__ import annotations

import sqlite3
import threading
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from modules.security import SecretManager

DEFAULT_DB_DIR = Path(__file__).resolve().parent / "database"
DEFAULT_DB_PATH = DEFAULT_DB_DIR / "dailytask_pro.db"


def utc_now_iso() -> str:
    return datetime.now().isoformat(timespec="seconds")


class Database:
    """Thread-safe SQLite3 manager with parameterized queries and duplicate prevention."""

    def __init__(self, db_path: Path | str | None = None) -> None:
        self.db_path = Path(db_path) if db_path else DEFAULT_DB_PATH
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self.secrets = SecretManager(self.db_path.parent)
        self._conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._init_schema()
        self._ensure_defaults()

    def close(self) -> None:
        with self._lock:
            self._conn.close()

    def _init_schema(self) -> None:
        with self._lock:
            self._conn.executescript(
                """
                PRAGMA foreign_keys = ON;
                PRAGMA journal_mode = WAL;

                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    full_name TEXT NOT NULL DEFAULT 'User',
                    email TEXT NOT NULL DEFAULT '',
                    timezone TEXT NOT NULL DEFAULT 'Africa/Addis_Ababa',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS tasks (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE,
                    title TEXT NOT NULL,
                    description TEXT NOT NULL DEFAULT '',
                    category TEXT NOT NULL DEFAULT 'Work',
                    priority TEXT NOT NULL DEFAULT 'medium'
                        CHECK (priority IN ('low', 'medium', 'high')),
                    status TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'completed')),
                    due_date TEXT NOT NULL,
                    due_time TEXT NOT NULL,
                    voice_enabled INTEGER NOT NULL DEFAULT 1,
                    notify_local INTEGER NOT NULL DEFAULT 1,
                    notify_telegram INTEGER NOT NULL DEFAULT 0,
                    notify_email INTEGER NOT NULL DEFAULT 0,
                    completed_at TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS task_schedules (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    task_id INTEGER NOT NULL UNIQUE REFERENCES tasks(id) ON DELETE CASCADE,
                    recurrence TEXT NOT NULL DEFAULT 'none'
                        CHECK (recurrence IN ('none', 'daily', 'weekly', 'monthly')),
                    remind_before_minutes INTEGER NOT NULL DEFAULT 0,
                    next_run_at TEXT NOT NULL,
                    last_fired_key TEXT,
                    enabled INTEGER NOT NULL DEFAULT 1,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS notes (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE,
                    title TEXT NOT NULL,
                    content TEXT NOT NULL DEFAULT '',
                    pinned INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS notification_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
                    task_title TEXT NOT NULL,
                    channel TEXT NOT NULL
                        CHECK (channel IN ('local', 'voice', 'telegram', 'email')),
                    status TEXT NOT NULL
                        CHECK (status IN ('sent', 'failed', 'skipped')),
                    message TEXT NOT NULL,
                    error_detail TEXT,
                    dispatch_key TEXT UNIQUE,
                    sent_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS user_settings (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    language TEXT NOT NULL DEFAULT 'am'
                        CHECK (language IN ('en', 'am')),
                    theme TEXT NOT NULL DEFAULT 'light'
                        CHECK (theme IN ('light', 'dark')),
                    voice_enabled INTEGER NOT NULL DEFAULT 1,
                    voice_gender TEXT NOT NULL DEFAULT 'female'
                        CHECK (voice_gender IN ('female', 'male')),
                    sound_enabled INTEGER NOT NULL DEFAULT 1,
                    default_remind_minutes INTEGER NOT NULL DEFAULT 0,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS telegram_config (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    enabled INTEGER NOT NULL DEFAULT 0,
                    bot_token_enc TEXT NOT NULL DEFAULT '',
                    chat_id TEXT NOT NULL DEFAULT '',
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS email_config (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    enabled INTEGER NOT NULL DEFAULT 0,
                    smtp_host TEXT NOT NULL DEFAULT 'smtp.gmail.com',
                    smtp_port INTEGER NOT NULL DEFAULT 587,
                    use_tls INTEGER NOT NULL DEFAULT 1,
                    sender_email TEXT NOT NULL DEFAULT '',
                    smtp_password_enc TEXT NOT NULL DEFAULT '',
                    recipient_email TEXT NOT NULL DEFAULT '',
                    updated_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_tasks_due ON tasks(due_date, due_time);
                CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
                CREATE INDEX IF NOT EXISTS idx_schedules_next ON task_schedules(next_run_at, enabled);
                CREATE INDEX IF NOT EXISTS idx_notif_sent_at ON notification_history(sent_at DESC);
                """
            )
            self._conn.commit()

    def _ensure_defaults(self) -> None:
        now = utc_now_iso()
        with self._lock:
            row = self._conn.execute("SELECT id FROM users WHERE id = 1").fetchone()
            if not row:
                self._conn.execute(
                    "INSERT INTO users (id, full_name, email, timezone, created_at, updated_at) "
                    "VALUES (1, ?, ?, ?, ?, ?)",
                    ("DailyTask User", "", "Africa/Addis_Ababa", now, now),
                )
            if not self._conn.execute("SELECT id FROM user_settings WHERE id = 1").fetchone():
                self._conn.execute(
                    "INSERT INTO user_settings (id, language, theme, voice_enabled, voice_gender, "
                    "sound_enabled, default_remind_minutes, updated_at) "
                    "VALUES (1, 'am', 'light', 1, 'female', 1, 0, ?)",
                    (now,),
                )
            if not self._conn.execute("SELECT id FROM telegram_config WHERE id = 1").fetchone():
                self._conn.execute(
                    "INSERT INTO telegram_config (id, enabled, bot_token_enc, chat_id, updated_at) "
                    "VALUES (1, 0, '', '', ?)",
                    (now,),
                )
            if not self._conn.execute("SELECT id FROM email_config WHERE id = 1").fetchone():
                self._conn.execute(
                    "INSERT INTO email_config (id, enabled, smtp_host, smtp_port, use_tls, "
                    "sender_email, smtp_password_enc, recipient_email, updated_at) "
                    "VALUES (1, 0, 'smtp.gmail.com', 587, 1, '', '', '', ?)",
                    (now,),
                )
            self._conn.commit()

    def execute(self, sql: str, params: tuple[Any, ...] = ()) -> sqlite3.Cursor:
        with self._lock:
            cur = self._conn.execute(sql, params)
            self._conn.commit()
            return cur

    def fetchall(self, sql: str, params: tuple[Any, ...] = ()) -> List[Dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(sql, params).fetchall()
            return [dict(r) for r in rows]

    def fetchone(self, sql: str, params: tuple[Any, ...] = ()) -> Optional[Dict[str, Any]]:
        with self._lock:
            row = self._conn.execute(sql, params).fetchone()
            return dict(row) if row else None

    # ---------- USER ----------

    def get_user(self) -> Dict[str, Any]:
        return self.fetchone("SELECT * FROM users WHERE id = 1") or {}

    def update_user(self, full_name: str, email: str, timezone: str = "Africa/Addis_Ababa") -> None:
        self.execute(
            "UPDATE users SET full_name = ?, email = ?, timezone = ?, updated_at = ? WHERE id = 1",
            (full_name.strip() or "User", email.strip(), timezone.strip() or "UTC", utc_now_iso()),
        )

    # ---------- SETTINGS ----------

    def get_settings(self) -> Dict[str, Any]:
        return self.fetchone("SELECT * FROM user_settings WHERE id = 1") or {
            "language": "am",
            "theme": "light",
            "voice_enabled": 1,
            "voice_gender": "female",
            "sound_enabled": 1,
            "default_remind_minutes": 0,
        }

    def update_settings(self, **kwargs: Any) -> Dict[str, Any]:
        allowed = {
            "language",
            "theme",
            "voice_enabled",
            "voice_gender",
            "sound_enabled",
            "default_remind_minutes",
        }
        current = self.get_settings()
        fields: List[str] = []
        values: List[Any] = []
        for k, v in kwargs.items():
            if k in allowed and v is not None:
                fields.append(f"{k} = ?")
                values.append(v)
        if fields:
            fields.append("updated_at = ?")
            values.append(utc_now_iso())
            self.execute(
                f"UPDATE user_settings SET {', '.join(fields)} WHERE id = 1",
                tuple(values),
            )
        return self.get_settings() if fields else current

    # ---------- TELEGRAM CONFIG ----------

    def get_telegram_config(self, include_secret: bool = False) -> Dict[str, Any]:
        row = self.fetchone("SELECT * FROM telegram_config WHERE id = 1") or {}
        token = self.secrets.get_secret(
            "TELEGRAM_BOT_TOKEN", "telegram_bot_token", row.get("bot_token_enc", "")
        )
        chat_id = row.get("chat_id", "")
        import os

        if not chat_id:
            chat_id = os.environ.get("TELEGRAM_CHAT_ID", "").strip()
        result: Dict[str, Any] = {
            "enabled": bool(row.get("enabled", 0)),
            "chat_id": chat_id,
            "token_configured": bool(token),
        }
        if include_secret:
            result["bot_token"] = token
        return result

    def update_telegram_config(
        self,
        enabled: bool,
        chat_id: str,
        bot_token: Optional[str] = None,
    ) -> None:
        current = self.fetchone("SELECT bot_token_enc FROM telegram_config WHERE id = 1") or {}
        enc_token = current.get("bot_token_enc", "")
        if bot_token is not None and bot_token.strip():
            enc_token = self.secrets.store_secret("telegram_bot_token", bot_token.strip())
        self.execute(
            "UPDATE telegram_config SET enabled = ?, bot_token_enc = ?, chat_id = ?, updated_at = ? "
            "WHERE id = 1",
            (1 if enabled else 0, enc_token, chat_id.strip(), utc_now_iso()),
        )

    # ---------- EMAIL CONFIG ----------

    def get_email_config(self, include_secret: bool = False) -> Dict[str, Any]:
        row = self.fetchone("SELECT * FROM email_config WHERE id = 1") or {}
        password = self.secrets.get_secret(
            "SMTP_PASSWORD", "smtp_password", row.get("smtp_password_enc", "")
        )
        result: Dict[str, Any] = {
            "enabled": bool(row.get("enabled", 0)),
            "smtp_host": row.get("smtp_host", "smtp.gmail.com"),
            "smtp_port": int(row.get("smtp_port", 587)),
            "use_tls": bool(row.get("use_tls", 1)),
            "sender_email": row.get("sender_email", ""),
            "recipient_email": row.get("recipient_email", ""),
            "password_configured": bool(password),
        }
        if include_secret:
            result["smtp_password"] = password
        return result

    def update_email_config(
        self,
        enabled: bool,
        smtp_host: str,
        smtp_port: int,
        use_tls: bool,
        sender_email: str,
        recipient_email: str,
        smtp_password: Optional[str] = None,
    ) -> None:
        current = self.fetchone("SELECT smtp_password_enc FROM email_config WHERE id = 1") or {}
        enc_pass = current.get("smtp_password_enc", "")
        if smtp_password is not None and smtp_password.strip():
            enc_pass = self.secrets.store_secret("smtp_password", smtp_password.strip())
        self.execute(
            "UPDATE email_config SET enabled = ?, smtp_host = ?, smtp_port = ?, use_tls = ?, "
            "sender_email = ?, smtp_password_enc = ?, recipient_email = ?, updated_at = ? "
            "WHERE id = 1",
            (
                1 if enabled else 0,
                smtp_host.strip() or "smtp.gmail.com",
                int(smtp_port),
                1 if use_tls else 0,
                sender_email.strip(),
                enc_pass,
                recipient_email.strip(),
                utc_now_iso(),
            ),
        )

    # ---------- NOTIFICATION HISTORY & DUPLICATE PREVENTION ----------

    def was_dispatched(self, dispatch_key: str) -> bool:
        if not dispatch_key:
            return False
        row = self.fetchone(
            "SELECT id FROM notification_history WHERE dispatch_key = ?",
            (dispatch_key,),
        )
        return row is not None

    def log_notification(
        self,
        task_id: Optional[int],
        task_title: str,
        channel: str,
        status: str,
        message: str,
        error_detail: Optional[str] = None,
        dispatch_key: Optional[str] = None,
    ) -> bool:
        """Insert a notification record. Returns False if dispatch_key already exists."""
        with self._lock:
            try:
                self._conn.execute(
                    "INSERT INTO notification_history "
                    "(task_id, task_title, channel, status, message, error_detail, dispatch_key, sent_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        task_id,
                        task_title,
                        channel,
                        status,
                        message,
                        error_detail,
                        dispatch_key,
                        utc_now_iso(),
                    ),
                )
                self._conn.commit()
                return True
            except sqlite3.IntegrityError:
                return False

    def list_notifications(
        self, channel: Optional[str] = None, limit: int = 100
    ) -> List[Dict[str, Any]]:
        if channel and channel in {"local", "voice", "telegram", "email"}:
            return self.fetchall(
                "SELECT * FROM notification_history WHERE channel = ? "
                "ORDER BY sent_at DESC, id DESC LIMIT ?",
                (channel, int(limit)),
            )
        return self.fetchall(
            "SELECT * FROM notification_history ORDER BY sent_at DESC, id DESC LIMIT ?",
            (int(limit),),
        )

    def clear_notifications(self) -> None:
        self.execute("DELETE FROM notification_history")
