"""Real Telegram Bot API notification service using python-telegram-bot."""

from __future__ import annotations

import asyncio
import re
from typing import Dict, List, Tuple

TOKEN_PATTERN = re.compile(r"^\d{5,20}:[A-Za-z0-9_-]{20,80}$")
CHAT_ID_PATTERN = re.compile(r"^-?\d{4,20}$")


def validate_token(bot_token: str) -> bool:
    return bool(TOKEN_PATTERN.match(bot_token.strip()))


def validate_chat_id(chat_id: str) -> bool:
    return bool(CHAT_ID_PATTERN.match(chat_id.strip()))


def redact(text: str, secret: str) -> str:
    if not secret:
        return text
    return text.replace(secret, "[REDACTED]")


class TelegramService:
    """Sends reminders and discovers numeric Chat IDs via python-telegram-bot."""

    def _run_async(self, coro):
        try:
            loop = asyncio.get_running_loop()
        except RuntimeError:
            loop = None
        if loop and loop.is_running():
            # Create isolated loop inside worker when called from an active async loop
            new_loop = asyncio.new_event_loop()
            try:
                return new_loop.run_until_complete(coro)
            finally:
                new_loop.close()
        return asyncio.run(coro)

    def send_message(self, bot_token: str, chat_id: str, text: str) -> Tuple[bool, str]:
        token = bot_token.strip()
        target = chat_id.strip()

        if not validate_token(token):
            return (False, "Invalid Telegram Bot Token format (get it from @BotFather).")
        if not validate_chat_id(target):
            return (
                False,
                "Chat ID must be numeric (e.g. 987654321). Telegram Bot API cannot send private "
                "messages using only a @username. Message your bot first, then click 'Find Chat ID'.",
            )

        try:
            from telegram import Bot  # type: ignore
        except ImportError:
            return (False, "python-telegram-bot is not installed. Run: pip install python-telegram-bot")

        async def _send() -> None:
            bot = Bot(token=token)
            await bot.send_message(chat_id=int(target), text=text[:4000])

        try:
            self._run_async(_send())
            return (True, "Telegram message delivered.")
        except Exception as exc:
            return (False, redact(f"Telegram delivery failed: {exc}", token))

    def find_chat_ids(self, bot_token: str) -> Tuple[bool, List[Dict[str, str]], str]:
        """Fetch recent chats that messaged the bot so the user can obtain their numeric Chat ID."""
        token = bot_token.strip()
        if not validate_token(token):
            return (False, [], "Invalid Telegram Bot Token format.")
        try:
            from telegram import Bot  # type: ignore
        except ImportError:
            return (False, [], "python-telegram-bot is not installed.")

        async def _fetch() -> List[Dict[str, str]]:
            bot = Bot(token=token)
            updates = await bot.get_updates(limit=20)
            seen = set()
            chats: List[Dict[str, str]] = []
            for upd in reversed(updates):
                msg = upd.effective_message
                chat = upd.effective_chat
                if not chat or str(chat.id) in seen:
                    continue
                seen.add(str(chat.id))
                name = chat.title or " ".join(
                    p for p in [chat.first_name, chat.last_name] if p
                ) or (chat.username or "Unknown")
                chats.append(
                    {
                        "chat_id": str(chat.id),
                        "label": f"{name} ({chat.id})",
                        "sample": (msg.text or "")[:30] if msg else "",
                    }
                )
            return chats

        try:
            chats = self._run_async(_fetch())
            if not chats:
                return (
                    False,
                    [],
                    "No recent messages found. Open Telegram, send 'Hi' to your bot, and retry.",
                )
            return (True, chats, f"Found {len(chats)} chat(s).")
        except Exception as exc:
            return (False, [], redact(f"Failed to query Telegram updates: {exc}", token))

    def test_connection(self, bot_token: str, chat_id: str, lang: str = "am") -> Tuple[bool, str]:
        msg = (
            "DailyTask Pro፡ የቴሌግራም ግንኙነት ፍተሻ ተሳክቷል።"
            if lang == "am"
            else "DailyTask Pro: Telegram Bot connection verified successfully."
        )
        return self.send_message(bot_token, chat_id, msg)
