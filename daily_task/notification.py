"""Cross-platform Desktop/Mobile Notification service via Plyer."""

from __future__ import annotations

from typing import Callable, Optional, Tuple


class NotificationService:
    """Sends native Windows Toast / Android Notifications with safe fallback."""

    def __init__(self, on_in_app_alert: Optional[Callable[[str, str], None]] = None) -> None:
        self.on_in_app_alert = on_in_app_alert

    def send(self, title: str, message: str, timeout: int = 8) -> Tuple[bool, str]:
        if self.on_in_app_alert:
            try:
                self.on_in_app_alert(title, message)
            except Exception:
                pass

        try:
            from plyer import notification  # type: ignore

            notification.notify(
                title=title[:120],
                message=message[:400],
                app_name="DailyTask Pro",
                timeout=timeout,
            )
            return (True, "Delivered via plyer native notification.")
        except Exception as exc:
            return (False, f"Native notification unavailable ({exc}). Logged in Notification Center.")
