"""Secure credential encryption and retrieval for DailyTask Pro.

Never hardcodes API keys or passwords. Resolution order:
1. Environment variable (e.g. TELEGRAM_BOT_TOKEN, SMTP_PASSWORD)
2. OS Keyring (when installed on Windows/macOS)
3. Fernet-encrypted value in SQLite using a per-device key file with 0600 permissions
"""

from __future__ import annotations

import base64
import hashlib
import os
import secrets
from pathlib import Path
from typing import Optional

try:
    from cryptography.fernet import Fernet, InvalidToken  # type: ignore

    _HAS_FERNET = True
except ImportError:
    Fernet = None  # type: ignore
    InvalidToken = Exception  # type: ignore
    _HAS_FERNET = False

try:
    import keyring  # type: ignore

    _HAS_KEYRING = True
except Exception:
    keyring = None  # type: ignore
    _HAS_KEYRING = False

SERVICE_NAME = "DailyTaskPro"


class SecretManager:
    """Encrypts sensitive tokens & SMTP passwords at rest without hardcoded secrets."""

    def __init__(self, key_dir: Path | str) -> None:
        self.key_dir = Path(key_dir)
        self.key_dir.mkdir(parents=True, exist_ok=True)
        self.key_file = self.key_dir / ".device_secret.key"
        self._key = self._load_or_create_key()
        self._fernet = Fernet(self._key) if _HAS_FERNET else None

    def _load_or_create_key(self) -> bytes:
        env_key = os.environ.get("DAILYTASK_MASTER_KEY", "").strip()
        if env_key:
            digest = hashlib.sha256(env_key.encode("utf-8")).digest()
            return base64.urlsafe_b64encode(digest)

        if self.key_file.exists():
            data = self.key_file.read_bytes().strip()
            if len(data) >= 32:
                return data

        new_key = (
            Fernet.generate_key()
            if _HAS_FERNET
            else base64.urlsafe_b64encode(secrets.token_bytes(32))
        )
        self.key_file.write_bytes(new_key)
        try:
            os.chmod(self.key_file, 0o600)
        except OSError:
            pass
        return new_key

    def encrypt(self, plaintext: str) -> str:
        if not plaintext:
            return ""
        raw = plaintext.encode("utf-8")
        if self._fernet is not None:
            return "fernet:" + self._fernet.encrypt(raw).decode("ascii")
        # Fallback stream obfuscation only when cryptography is unavailable
        key_bytes = hashlib.sha256(self._key).digest()
        masked = bytes(b ^ key_bytes[i % len(key_bytes)] for i, b in enumerate(raw))
        return "obf:" + base64.urlsafe_b64encode(masked).decode("ascii")

    def decrypt(self, ciphertext: str) -> str:
        if not ciphertext:
            return ""
        if ciphertext.startswith("fernet:") and self._fernet is not None:
            token = ciphertext[len("fernet:") :].encode("ascii")
            try:
                return self._fernet.decrypt(token).decode("utf-8")
            except InvalidToken:
                return ""
        if ciphertext.startswith("obf:"):
            encoded = ciphertext[len("obf:") :].encode("ascii")
            try:
                masked = base64.urlsafe_b64decode(encoded)
                key_bytes = hashlib.sha256(self._key).digest()
                raw = bytes(b ^ key_bytes[i % len(key_bytes)] for i, b in enumerate(masked))
                return raw.decode("utf-8")
            except Exception:
                return ""
        return ciphertext

    def get_secret(self, env_var: str, account_name: str, encrypted_db_value: str) -> str:
        env_val = os.environ.get(env_var, "").strip()
        if env_val:
            return env_val
        if _HAS_KEYRING:
            try:
                kr_val = keyring.get_password(SERVICE_NAME, account_name)
                if kr_val:
                    return kr_val.strip()
            except Exception:
                pass
        return self.decrypt(encrypted_db_value)

    def store_secret(self, account_name: str, value: str) -> str:
        """Store secret in OS keyring when available and return encrypted SQLite copy."""
        cleaned = value.strip()
        if not cleaned:
            if _HAS_KEYRING:
                try:
                    keyring.delete_password(SERVICE_NAME, account_name)
                except Exception:
                    pass
            return ""
        if _HAS_KEYRING:
            try:
                keyring.set_password(SERVICE_NAME, account_name, cleaned)
            except Exception:
                pass
        return self.encrypt(cleaned)


def mask_secret(value: Optional[str]) -> str:
    if not value:
        return ""
    if len(value) <= 6:
        return "*" * len(value)
    return f"{value[:3]}...{value[-3:]}"
