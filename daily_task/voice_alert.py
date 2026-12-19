"""Amharic & English Voice Alert and Chime Engine for DailyTask Pro.

Engine truth & transparency:
1. edge-tts (Online, Verified Amharic): Uses Microsoft neural voices:
   - Amharic Female: am-ET-MekdesNeural
   - Amharic Male:   am-ET-AmehaNeural
   - English Female: en-US-AriaNeural
   - English Male:   en-US-GuyNeural
   Produces natural, clear Amharic speech when internet is available.
2. Android Native TTS via pyjnius (Offline/Online):
   Uses Android's built-in TextToSpeech with Locale("am", "ET"). Works OFFLINE
   if the user has installed the Amharic voice pack in Android Settings.
3. pyttsx3 Fallback (Desktop Offline, English only):
   Windows SAPI5 does NOT include an Amharic voice by default, so pyttsx3 is
   used strictly as an offline fallback for non-Amharic text.
"""

from __future__ import annotations

import asyncio
import math
import os
import struct
import sys
import tempfile
import threading
import wave
from pathlib import Path
from typing import Dict, Tuple

SOUNDS_DIR = Path(__file__).resolve().parent / "assets" / "sounds"
DEFAULT_CHIME_PATH = SOUNDS_DIR / "alert_chime.wav"

AMHARIC_VOICES = {
    "female": "am-ET-MekdesNeural",
    "male": "am-ET-AmehaNeural",
}
ENGLISH_VOICES = {
    "female": "en-US-AriaNeural",
    "male": "en-US-GuyNeural",
}


def contains_amharic(text: str) -> bool:
    """Return True if text contains Ethiopic (Amharic) Unicode characters."""
    return any("\u1200" <= ch <= "\u137f" for ch in text)


def ensure_chime_wav(path: Path = DEFAULT_CHIME_PATH) -> Path:
    """Generate a pleasant two-tone WAV alert chime using stdlib wave/math if absent."""
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists() and path.stat().st_size > 1000:
        return path

    sample_rate = 22050
    notes = [(523.25, 0.22), (659.25, 0.36)]  # C5 -> E5 soft chime
    frames = bytearray()
    for freq, duration in notes:
        total = int(sample_rate * duration)
        for i in range(total):
            t = i / sample_rate
            env = math.exp(-5.0 * t)
            sample = int(14000 * env * math.sin(2.0 * math.pi * freq * t))
            frames.extend(struct.pack("<h", max(-32767, min(32767, sample))))

    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(bytes(frames))
    return path


def is_android() -> bool:
    return "ANDROID_ARGUMENT" in os.environ or sys.platform == "android"


def detect_tts_capabilities() -> Dict[str, object]:
    """Inspect installed TTS backends honestly."""
    has_edge_tts = False
    has_pygame = False
    has_pyttsx3 = False
    try:
        import edge_tts  # noqa: F401

        has_edge_tts = True
    except ImportError:
        pass
    try:
        import pygame  # noqa: F401

        has_pygame = True
    except ImportError:
        pass
    try:
        import pyttsx3  # noqa: F401

        has_pyttsx3 = True
    except ImportError:
        pass

    return {
        "platform": "android" if is_android() else sys.platform,
        "edge_tts_available": has_edge_tts,
        "amharic_online_ready": has_edge_tts,
        "android_native_tts": is_android(),
        "pygame_audio": has_pygame,
        "pyttsx3_offline_english": has_pyttsx3,
        "chime_ready": True,
    }


def _play_audio_file(file_path: Path) -> Tuple[bool, str]:
    """Play WAV or MP3 across Android, Windows, Linux, and macOS."""
    if is_android():
        try:
            from jnius import autoclass  # type: ignore

            MediaPlayer = autoclass("android.media.MediaPlayer")
            player = MediaPlayer()
            player.setDataSource(str(file_path))
            player.prepare()
            player.start()
            return (True, "android-mediaplayer")
        except Exception as exc:
            return (False, f"Android audio error: {exc}")

    try:
        import pygame  # type: ignore

        if not pygame.mixer.get_init():
            pygame.mixer.init()
        pygame.mixer.music.load(str(file_path))
        pygame.mixer.music.play()
        return (True, "pygame")
    except Exception:
        pass

    if sys.platform == "win32" and file_path.suffix.lower() == ".wav":
        try:
            import winsound

            winsound.PlaySound(str(file_path), winsound.SND_FILENAME | winsound.SND_ASYNC)
            return (True, "winsound")
        except Exception as exc:
            return (False, f"winsound error: {exc}")

    return (False, "No audio playback library available (install pygame).")


def _speak_edge_tts(text: str, lang: str, gender: str) -> Tuple[bool, str]:
    try:
        import edge_tts  # type: ignore
    except ImportError:
        return (False, "edge-tts is not installed.")

    use_amharic = contains_amharic(text) or lang == "am"
    voice_map = AMHARIC_VOICES if use_amharic else ENGLISH_VOICES
    voice = voice_map.get(gender, voice_map["female"])

    fd, tmp_path = tempfile.mkstemp(prefix="dailytask_tts_", suffix=".mp3")
    os.close(fd)
    out_file = Path(tmp_path)

    async def _synthesize() -> None:
        communicate = edge_tts.Communicate(text=text, voice=voice)
        await communicate.save(str(out_file))

    try:
        asyncio.run(_synthesize())
        ok, backend = _play_audio_file(out_file)
        if not ok:
            return (False, backend)
        # Clean up temp MP3 after playback finishes
        def _cleanup() -> None:
            import time

            time.sleep(15)
            try:
                out_file.unlink(missing_ok=True)
            except OSError:
                pass

        threading.Thread(target=_cleanup, daemon=True).start()
        return (True, f"edge-tts ({voice})")
    except Exception as exc:
        out_file.unlink(missing_ok=True)
        return (False, f"edge-tts failed (check internet connection): {exc}")


def _speak_android_native(text: str, lang: str) -> Tuple[bool, str]:
    try:
        from jnius import autoclass  # type: ignore

        PythonActivity = autoclass("org.kivy.android.PythonActivity")
        TextToSpeech = autoclass("android.speech.tts.TextToSpeech")
        Locale = autoclass("java.util.Locale")
        tts = TextToSpeech(PythonActivity.mActivity, None)
        locale = Locale("am", "ET") if (contains_amharic(text) or lang == "am") else Locale.US
        tts.setLanguage(locale)
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, None, "dailytask_alert")
        return (True, f"android-tts ({locale.toString()})")
    except Exception as exc:
        return (False, f"Android native TTS failed: {exc}")


def _speak_pyttsx3_english(text: str) -> Tuple[bool, str]:
    if contains_amharic(text):
        return (
            False,
            "pyttsx3/Windows SAPI5 does not support Amharic by default. "
            "Connect to the internet for edge-tts (am-ET-MekdesNeural) or use Android TTS.",
        )
    try:
        import pyttsx3  # type: ignore

        engine = pyttsx3.init()
        engine.setProperty("rate", 165)
        engine.say(text)
        engine.runAndWait()
        engine.stop()
        return (True, "pyttsx3 (offline English)")
    except Exception as exc:
        return (False, f"pyttsx3 failed: {exc}")


class VoiceAlertService:
    """Plays alert chimes and speaks Amharic/English reminders on a background thread."""

    def __init__(self) -> None:
        self.chime_path = ensure_chime_wav()

    def play_chime(self) -> Tuple[bool, str]:
        self.chime_path = ensure_chime_wav(self.chime_path)
        return _play_audio_file(self.chime_path)

    def speak(
        self,
        text: str,
        lang: str = "am",
        gender: str = "female",
        play_chime_first: bool = True,
    ) -> Tuple[bool, str]:
        if play_chime_first:
            self.play_chime()

        # Priority 1: Android native TTS (supports offline Amharic voice pack)
        if is_android():
            ok, info = _speak_android_native(text, lang)
            if ok:
                return (True, info)

        # Priority 2: Verified online neural Amharic/English TTS (edge-tts)
        ok, info = _speak_edge_tts(text, lang, gender)
        if ok:
            return (True, info)

        # Priority 3: Offline desktop English fallback (honest about Amharic limit)
        ok_fb, info_fb = _speak_pyttsx3_english(text)
        if ok_fb:
            return (True, info_fb)

        return (False, f"{info} | Fallback: {info_fb}")

    def speak_async(
        self,
        text: str,
        lang: str = "am",
        gender: str = "female",
        play_chime_first: bool = True,
        on_done=None,
    ) -> None:
        def _worker() -> None:
            result = self.speak(text, lang=lang, gender=gender, play_chime_first=play_chime_first)
            if on_done:
                on_done(result)

        threading.Thread(target=_worker, daemon=True).start()
