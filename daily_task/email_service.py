"""Real SMTP Email notification service using Python's built-in smtplib."""

from __future__ import annotations

import ipaddress
import re
import smtplib
import ssl
from email.message import EmailMessage
from typing import Tuple

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def validate_email(address: str) -> bool:
    return bool(EMAIL_PATTERN.match(address.strip()))


def is_blocked_host(host: str) -> bool:
    lower = host.strip().lower()
    if not lower or lower in {"localhost", "metadata.google.internal"} or lower.endswith(".local"):
        return True
    try:
        ip = ipaddress.ip_address(lower)
        return ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved
    except ValueError:
        return False


class EmailService:
    """Sends real TLS-protected reminder emails without hardcoded passwords."""

    def send_email(
        self,
        smtp_host: str,
        smtp_port: int,
        use_tls: bool,
        sender_email: str,
        smtp_password: str,
        recipient_email: str,
        subject: str,
        body: str,
    ) -> Tuple[bool, str]:
        host = smtp_host.strip()
        sender = sender_email.strip()
        recipient = recipient_email.strip()

        if is_blocked_host(host):
            return (False, "SMTP host must be a valid public mail server (e.g. smtp.gmail.com).")
        if not validate_email(sender):
            return (False, "Sender email address is invalid.")
        if not validate_email(recipient):
            return (False, "Recipient email address is invalid.")
        if not smtp_password:
            return (
                False,
                "SMTP password / App Password is missing. Set SMTP_PASSWORD env var or enter it in Settings.",
            )

        msg = EmailMessage()
        msg["Subject"] = subject[:200]
        msg["From"] = sender
        msg["To"] = recipient
        msg.set_content(body)

        context = ssl.create_default_context()
        try:
            if int(smtp_port) == 465:
                with smtplib.SMTP_SSL(host, int(smtp_port), context=context, timeout=12) as server:
                    server.login(sender, smtp_password)
                    server.send_message(msg)
            else:
                with smtplib.SMTP(host, int(smtp_port), timeout=12) as server:
                    server.ehlo()
                    if use_tls:
                        server.starttls(context=context)
                        server.ehlo()
                    server.login(sender, smtp_password)
                    server.send_message(msg)
            return (True, f"Email sent to {recipient}.")
        except smtplib.SMTPAuthenticationError:
            return (
                False,
                "SMTP login rejected. For Gmail, use a 16-character Google App Password (not your regular password).",
            )
        except Exception as exc:
            return (False, f"SMTP delivery failed: {exc}")

    def test_connection(
        self,
        smtp_host: str,
        smtp_port: int,
        use_tls: bool,
        sender_email: str,
        smtp_password: str,
        recipient_email: str,
        lang: str = "am",
    ) -> Tuple[bool, str]:
        subject = "DailyTask Pro — Email Alert Test"
        body = (
            "DailyTask Pro፡ የኢሜይል SMTP ግንኙነት ፍተሻ ተሳክቷል።"
            if lang == "am"
            else "DailyTask Pro: Your SMTP email notification connection is working."
        )
        return self.send_email(
            smtp_host=smtp_host,
            smtp_port=smtp_port,
            use_tls=use_tls,
            sender_email=sender_email,
            smtp_password=smtp_password,
            recipient_email=recipient_email,
            subject=subject,
            body=body,
        )
