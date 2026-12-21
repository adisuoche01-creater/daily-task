"""
================================================================================
Automated Repeated Daily Task Reminder System (አውቶማቲክ ተደጋጋሚ የዕለት ተግባር ማሳሰቢያ ሲስተም)
Single-File Pure Python Desktop Edition — main.py
================================================================================

100% Pure Python (NO HTML, CSS, JavaScript, React, or Node.js).
Runs directly in VS Code on Windows, macOS, or Linux:

    python main.py

Optional packages for enhanced features (all standard features work without them):
    pip install edge-tts pyttsx3 plyer

- Standard Library (built into Python — zero install needed):
    tkinter, sqlite3, hashlib, hmac, secrets, smtplib, email, urllib, threading,
    calendar, datetime, json, os, sys, tempfile, asyncio, ctypes (Windows audio)
- Optional:
    edge-tts  -> Clear neural Amharic (Mekdes / Ameha) & English (Aria / Guy) voice
    pyttsx3   -> Offline voice alert fallback when there is no internet
    plyer     -> Native Windows / Linux / macOS desktop notifications

Author-ready, clean, modular OOP design inside ONE single file so it can be
opened, reviewed, copied, and executed directly in Visual Studio Code.
================================================================================
"""

from __future__ import annotations

import asyncio
import calendar
import ctypes
import datetime
import hashlib
import hmac
import html
import json
import os
import platform
import re
import secrets
import smtplib
import socket
import sqlite3
import ssl
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from email.message import EmailMessage
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

# GUI imports (built into standard Python on Windows & macOS)
try:
    import tkinter as tk
    from tkinter import filedialog, font as tkfont, messagebox, ttk
except ImportError:  # pragma: no cover - allows headless unit testing
    tk = None  # type: ignore
    ttk = None  # type: ignore
    tkfont = None  # type: ignore
    messagebox = None  # type: ignore
    filedialog = None  # type: ignore

# Optional integrations (graceful fallback if not installed)
try:
    import edge_tts  # type: ignore
except ImportError:
    edge_tts = None

try:
    import pyttsx3  # type: ignore
except ImportError:
    pyttsx3 = None

try:
    from plyer import notification as plyer_notification  # type: ignore
except ImportError:
    plyer_notification = None


# ==============================================================================
# 1. CONFIGURATION & CONSTANTS
# ==============================================================================

def _load_local_env(env_path: Path) -> None:
    """Load optional KEY=VALUE pairs from a .env file beside main.py (stdlib only)."""
    if not env_path.is_file():
        return
    try:
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            k = key.strip()
            v = val.strip().strip('"').strip("'")
            if k and k not in os.environ:
                os.environ[k] = v
    except OSError:
        pass


APP_DIR = Path(__file__).resolve().parent
_load_local_env(APP_DIR / ".env")
DATA_DIR = APP_DIR / "database"
DB_PATH = DATA_DIR / "daily_task.db"
AUDIO_TEMP_DIR = Path(tempfile.gettempdir()) / "daily_task_reminder_audio"

OWNER_EMAIL = "adisuoche01@gmail.com"
OWNER_TELEGRAM_CHAT_ID = "6818147683"

CATEGORIES = ["Work", "Personal", "Health", "Finance", "Study", "Meeting"]
PRIORITIES = ["low", "medium", "high"]
RECURRENCES = ["daily", "weekdays", "weekly", "monthly", "none"]

SCHEDULER_INTERVAL_SECONDS = 10
STALE_ALERT_WINDOW_SECONDS = 12 * 3600  # Do not flood alerts older than 12 hours

DEFAULT_USER_SETTINGS: Dict[str, Any] = {
    "language": "en",
    "theme": "light",
    "default_reminder_minutes": 5,
    "quiet_hours_enabled": False,
    "quiet_hours_start": "22:00",
    "quiet_hours_end": "07:00",
    "voice_enabled": True,
    "voice_gender": "female",
    "voice_rate": 1.0,
    "desktop_notifications_enabled": True,
    "telegram_enabled": False,
    "telegram_bot_token": "",
    "telegram_chat_id": "",
    "email_enabled": False,
    "smtp_host": "",
    "smtp_port": 587,
    "smtp_secure": False,
    "smtp_user": "",
    "smtp_pass": "",
    "smtp_from": "",
    "email_recipient": "",
}


# ==============================================================================
# 2. BILINGUAL TRANSLATIONS (ENGLISH <-> AMHARIC)
# ==============================================================================

TRANSLATIONS: Dict[str, Dict[str, str]] = {
    "en": {
        "brand": "Automated Repeated Daily Task Reminder System",
        "brand_short": "DailyTask Reminder",
        "nav_dashboard": "Dashboard",
        "nav_tasks": "Tasks",
        "nav_calendar": "Calendar",
        "nav_notepad": "Notepad",
        "nav_alerts": "Alerts",
        "nav_settings": "Settings",
        "nav_developed_by": "Developed by",
        "developed_by_role": "System Developer",
        "developed_by_name": "Adisu Oche",
        "sign_out": "Sign Out",
        "theme_light": "Light",
        "theme_dark": "Dark",
        "new_task": "+ New Task",
        "save": "Save",
        "cancel": "Cancel",
        "delete": "Delete",
        "edit": "Edit",
        "close": "Close",
        "complete": "Complete",
        "reopen": "Reopen",
        "snooze_10": "Snooze 10m",
        "snooze_15": "Snooze 15m",
        "speak": "Speak",
        "send_now": "Send Alert Now",
        "replay_voice": "Replay Voice",
        "dismiss": "Dismiss",
        "search": "Search",
        "add_task": "Add Task",
        "create_first": "Create Your First Task",
        # Auth
        "auth_sign_in_title": "Welcome Back",
        "auth_sign_up_title": "Create Your Account",
        "auth_sign_in_sub": "Sign in to access your private daily tasks and reminders.",
        "auth_sign_up_sub": "Create a private account for repeated daily tasks, voice, Telegram, and email alerts.",
        "auth_tab_in": "Sign In",
        "auth_tab_up": "Create Account",
        "auth_name": "Full Name",
        "auth_email": "Email Address",
        "auth_password": "Password (min 8 chars)",
        "auth_confirm": "Confirm Password",
        "auth_err_name": "Please enter your name.",
        "auth_err_email": "Please enter a valid email address.",
        "auth_err_pw_len": "Password must be at least 8 characters.",
        "auth_err_pw_match": "Passwords do not match.",
        "auth_err_login": "Invalid email or password.",
        "auth_err_exists": "An account with this email already exists.",
        # Dashboard
        "morning": "Good morning",
        "afternoon": "Good afternoon",
        "evening": "Good evening",
        "empty_title": "Your dashboard is clean and ready",
        "empty_desc": "No sample data is loaded. Add your first repeated daily task to see your schedule, progress, and upcoming reminders here.",
        "kpi_today": "Today's Tasks",
        "kpi_completed": "Completed",
        "kpi_due_soon": "Due in 24h",
        "kpi_overdue": "Overdue",
        "today_schedule": "Today's Schedule",
        "upcoming": "Upcoming Reminders",
        "weekly_activity": "This Week",
        "recent_alerts": "Recent Alerts",
        "next_reminder": "Next reminder",
        "no_upcoming": "No upcoming reminders yet",
        "no_today": "No tasks scheduled for today.",
        "quick_placeholder": "Enter a daily task title...",
        "done_today": "completed today",
        # Tasks
        "tasks_title": "Tasks",
        "filter_all": "All",
        "filter_today": "Today",
        "filter_pending": "Pending",
        "filter_completed": "Completed",
        "filter_overdue": "Overdue",
        "no_tasks": "No tasks match this filter.",
        "col_title": "Title",
        "col_schedule": "Date & Time",
        "col_category": "Category",
        "col_priority": "Priority",
        "col_repeat": "Repeat",
        "col_status": "Status",
        "col_channels": "Channels",
        "status_pending": "Pending",
        "status_completed": "Completed",
        "status_overdue": "Overdue",
        # Task Modal
        "modal_create": "Create Task",
        "modal_edit": "Edit Task",
        "field_title": "Task Title",
        "field_desc": "Description (optional)",
        "field_category": "Category",
        "field_priority": "Priority",
        "field_date": "Date (YYYY-MM-DD)",
        "field_hour": "Hour (00-23)",
        "field_minute": "Minute (00-59)",
        "field_lead": "Remind Before (min)",
        "field_repeat": "Repeat",
        "field_channels": "Alert Channels",
        "ch_desktop": "Desktop Notification",
        "ch_voice": "Voice Alert",
        "ch_telegram": "Telegram",
        "ch_email": "Email",
        "preview_voice": "Preview Voice",
        # Calendar
        "cal_title": "Monthly Calendar",
        "cal_prev": "< Prev",
        "cal_next": "Next >",
        "cal_add_day": "Add Task on Day",
        "cal_no_day": "No tasks scheduled on this day.",
        # Notepad
        "note_title": "Notepad",
        "note_new": "+ New Note",
        "note_pin": "Pin / Unpin",
        "note_read": "Read Aloud",
        "note_export": "Export .txt",
        "note_untitled": "Untitled Note",
        "note_saved": "Note saved.",
        "note_link": "Linked Task",
        "note_none": "None",
        "note_empty": "Select or create a note to get started.",
        # Alerts
        "alerts_title": "Alerts & Delivery Log",
        "test_voice": "Test Voice Alert",
        "test_desktop": "Test Notification",
        "clear_log": "Clear Log",
        "col_time": "Time",
        "col_task": "Task / Event",
        "col_channel": "Channel",
        "col_result": "Status",
        "col_msg": "Details",
        "alarm_due": "Reminder Due Now",
        # Settings
        "settings_title": "Settings",
        "sec_general": "Language & Appearance",
        "sec_voice": "Voice Alert",
        "sec_telegram": "Telegram Reminders",
        "sec_email": "Email Reminders",
        "field_lang": "Language",
        "field_theme": "Theme",
        "field_default_lead": "Default Lead Time (min)",
        "enable_quiet": "Enable Quiet Hours",
        "quiet_start": "Start (HH:MM)",
        "quiet_end": "End (HH:MM)",
        "enable_voice": "Enable Voice Alerts",
        "voice_gender": "Voice Style",
        "voice_female": "Female (Mekdes / Aria)",
        "voice_male": "Male (Ameha / Guy)",
        "voice_speed": "Speed (0.6 - 1.5)",
        "enable_desktop": "Enable Desktop Notifications",
        "enable_tg": "Send reminders on Telegram",
        "tg_token": "Bot Token (leave blank to keep saved)",
        "tg_chat_id": "Your Telegram Chat ID",
        "verify_bot": "Verify Bot",
        "find_chat_id": "Find My Chat ID",
        "test_tg": "Send Test Message",
        "enable_email": "Send reminders to my email",
        "smtp_host": "Mail Server (auto-detected)",
        "smtp_port": "Port",
        "smtp_ssl": "Use SSL",
        "smtp_user": "Sender Email",
        "smtp_pass": "App Password (leave blank to keep saved)",
        "email_to": "Your Email Address",
        "test_email": "Send Test Email",
        "save_settings": "Save Settings",
        "settings_saved": "Settings saved successfully.",
    },
    "am": {
        "brand": "አውቶማቲክ ተደጋጋሚ የዕለት ተግባር ማሳሰቢያ ሲስተም",
        "brand_short": "DailyTask ማሳሰቢያ",
        "nav_dashboard": "ዳሽቦርድ",
        "nav_tasks": "ተግባራት",
        "nav_calendar": "ቀን መቁጠሪያ",
        "nav_notepad": "ማስታወሻ",
        "nav_alerts": "ማሳወቂያዎች",
        "nav_settings": "ቅንብሮች",
        "nav_developed_by": "Developed by",
        "developed_by_role": "System Developer",
        "developed_by_name": "Adisu Oche",
        "sign_out": "ውጣ",
        "theme_light": "ብርሃን",
        "theme_dark": "ጨለማ",
        "new_task": "+ አዲስ ተግባር",
        "save": "አስቀምጥ",
        "cancel": "ሰርዝ",
        "delete": "አጥፋ",
        "edit": "አስተካክል",
        "close": "ዝጋ",
        "complete": "አጠናቅቅ",
        "reopen": "እንደገና ክፈት",
        "snooze_10": "10 ደቂቃ አዘግይ",
        "snooze_15": "15 ደቂቃ አዘግይ",
        "speak": "አንብብ",
        "send_now": "አሁን ላክ",
        "replay_voice": "ድምፅ ድገም",
        "dismiss": "ዝጋ",
        "search": "ፈልግ",
        "add_task": "አክል",
        "create_first": "የመጀመሪያ ተግባርዎን ይፍጠሩ",
        # Auth
        "auth_sign_in_title": "እንኳን በደህና ተመለሱ",
        "auth_sign_up_title": "አዲስ አካውንት ይፍጠሩ",
        "auth_sign_in_sub": "የግል ተግባራትዎን እና ማሳሰቢያዎችዎን ለማየት ይግቡ።",
        "auth_sign_up_sub": "ተደጋጋሚ ተግባር፣ የድምፅ፣ የቴሌግራም እና የኢሜይል ማሳሰቢያ ለመጠቀም ይመዝገቡ።",
        "auth_tab_in": "ግባ",
        "auth_tab_up": "አካውንት ፍጠር",
        "auth_name": "ሙሉ ስም",
        "auth_email": "ኢሜይል አድራሻ",
        "auth_password": "የይለፍ ቃል (ቢያንስ 8 ፊደላት)",
        "auth_confirm": "የይለፍ ቃል ያረጋግጡ",
        "auth_err_name": "እባክዎ ስምዎን ያስገቡ።",
        "auth_err_email": "እባክዎ ትክክለኛ ኢሜይል ያስገቡ።",
        "auth_err_pw_len": "የይለፍ ቃል ቢያንስ 8 ፊደላት መሆን አለበት።",
        "auth_err_pw_match": "የይለፍ ቃሎቹ አይመሳሰሉም።",
        "auth_err_login": "ኢሜይል ወይም የይለፍ ቃል ትክክል አይደለም።",
        "auth_err_exists": "በዚህ ኢሜይል ቀድሞውኑ አካውንት አለ።",
        # Dashboard
        "morning": "እንደምን አደሩ",
        "afternoon": "እንደምን ዋሉ",
        "evening": "እንደምን አመሹ",
        "empty_title": "ዳሽቦርድዎ ንጹ እና ዝግጁ ነው",
        "empty_desc": "ምንም የናሙና መረጃ የለም። የመጀመሪያ ተደጋጋሚ የዕለት ተግባርዎን ሲያክሉ እዚህ በግልጽ ይታያል።",
        "kpi_today": "የዛሬ ተግባራት",
        "kpi_completed": "የተጠናቀቁ",
        "kpi_due_soon": "በ24 ሰዓት ውስጥ",
        "kpi_overdue": "ያለፈባቸው",
        "today_schedule": "የዛሬ መርሃ ግብር",
        "upcoming": "ቀጣይ ማሳሰቢያዎች",
        "weekly_activity": "የዚህ ሳምንት እንቅስቃሴ",
        "recent_alerts": "የቅርብ ማሳወቂያዎች",
        "next_reminder": "ቀጣይ ማሳሰቢያ",
        "no_upcoming": "እስካሁን የተያዘ ማሳሰቢያ የለም",
        "no_today": "ለዛሬ የተያዘ ተግባር የለም።",
        "quick_placeholder": "የዕለት ተግባር ርዕስ ይጻፉ...",
        "done_today": "ዛሬ ተጠናቀዋል",
        # Tasks
        "tasks_title": "ተግባራት",
        "filter_all": "ሁሉም",
        "filter_today": "ዛሬ",
        "filter_pending": "በመጠባበቅ",
        "filter_completed": "የተጠናቀቁ",
        "filter_overdue": "ያለፈባቸው",
        "no_tasks": "በዚህ ማጣሪያ የሚዛመድ ተግባር አልተገኘም።",
        "col_title": "ርዕስ",
        "col_schedule": "ቀንና ሰዓት",
        "col_category": "ምድብ",
        "col_priority": "ደረጃ",
        "col_repeat": "ድግግሞሽ",
        "col_status": "ሁኔታ",
        "col_channels": "ማሳወቂያ",
        "status_pending": "በመጠባበቅ",
        "status_completed": "ተጠናቋል",
        "status_overdue": "አልፎበታል",
        # Task Modal
        "modal_create": "አዲስ ተግባር ፍጠር",
        "modal_edit": "ተግባር አስተካክል",
        "field_title": "የተግባሩ ርዕስ",
        "field_desc": "ማብራሪያ (አማራጭ)",
        "field_category": "ምድብ",
        "field_priority": "ቅድሚያ ደረጃ",
        "field_date": "ቀን (YYYY-MM-DD)",
        "field_hour": "ሰዓት (00-23)",
        "field_minute": "ደቂቃ (00-59)",
        "field_lead": "ቀድሞ ማሳሰቢያ (ደቂቃ)",
        "field_repeat": "ድግግሞሽ",
        "field_channels": "የማሳወቂያ መንገዶች",
        "ch_desktop": "የኮምፒውተር ማሳወቂያ",
        "ch_voice": "የድምፅ ማሳሰቢያ",
        "ch_telegram": "ቴሌግራም",
        "ch_email": "ኢሜይል",
        "preview_voice": "ድምፅ ስማ",
        # Calendar
        "cal_title": "ወርሃዊ ቀን መቁጠሪያ",
        "cal_prev": "< ያለፈው",
        "cal_next": "ቀጣዩ >",
        "cal_add_day": "በዚህ ቀን ተግባር ጨምር",
        "cal_no_day": "በዚህ ቀን የተያዘ ተግባር የለም።",
        # Notepad
        "note_title": "ማስታወሻ",
        "note_new": "+ አዲስ ማስታወሻ",
        "note_pin": "ሰካ / ንቀል",
        "note_read": "በድምፅ አንብብ",
        "note_export": ".txt አውርድ",
        "note_untitled": "ርዕስ የሌለው ማስታወሻ",
        "note_saved": "ማስታወሻው ተቀምጧል።",
        "note_link": "የተያያዘ ተግባር",
        "note_none": "የለም",
        "note_empty": "ማስታወሻ ይምረጡ ወይም አዲስ ይፍጠሩ።",
        # Alerts
        "alerts_title": "ማሳወቂያዎች እና ታሪክ",
        "test_voice": "የድምፅ ፍተሻ",
        "test_desktop": "ማሳወቂያ ሞክር",
        "clear_log": "ታሪክ አጽዳ",
        "col_time": "ሰዓት",
        "col_task": "ተግባር / ሁነት",
        "col_channel": "መንገድ",
        "col_result": "ሁኔታ",
        "col_msg": "ዝርዝር",
        "alarm_due": "የማሳሰቢያ ሰዓት ደርሷል",
        # Settings
        "settings_title": "ቅንብሮች",
        "sec_general": "ቋንቋ እና ገጽታ",
        "sec_voice": "የድምፅ ማሳሰቢያ",
        "sec_telegram": "የቴሌግራም ማሳሰቢያ",
        "sec_email": "የኢሜይል ማሳሰቢያ",
        "field_lang": "ቋንቋ",
        "field_theme": "ገጽታ",
        "field_default_lead": "ነባሪ ማሳሰቢያ ጊዜ (ደቂቃ)",
        "enable_quiet": "የጸጥታ ሰዓታት አብራ",
        "quiet_start": "መጀመሪያ (HH:MM)",
        "quiet_end": "መጨረሻ (HH:MM)",
        "enable_voice": "የድምፅ ማሳሰቢያ አብራ",
        "voice_gender": "የድምፅ ዓይነት",
        "voice_female": "ሴት (Mekdes / Aria)",
        "voice_male": "ወንድ (Ameha / Guy)",
        "voice_speed": "ፍጥነት (0.6 - 1.5)",
        "enable_desktop": "የኮምፒውተር ማሳወቂያ አብራ",
        "enable_tg": "ማሳሰቢያዎች በቴሌግራም ይድረሱኝ",
        "tg_token": "Bot Token (ያለውን ለማቆየት ባዶ ይተዉት)",
        "tg_chat_id": "የእርስዎ Telegram Chat ID",
        "verify_bot": "ቦቱን አረጋግጥ",
        "find_chat_id": "የእኔን Chat ID ፈልግ",
        "test_tg": "የሙከራ መልእክት ላክ",
        "enable_email": "ማሳሰቢያዎች በኢሜይል ይድረሱኝ",
        "smtp_host": "የኢሜይል ሰርቨር (በራስ-ሰር ይሞላል)",
        "smtp_port": "Port",
        "smtp_ssl": "SSL ተጠቀም",
        "smtp_user": "ላኪ ኢሜይል",
        "smtp_pass": "App Password (ያለውን ለማቆየት ባዶ ይተዉት)",
        "email_to": "የእርስዎ ኢሜይል አድራሻ",
        "test_email": "የሙከራ ኢሜይል ላክ",
        "save_settings": "ቅንብሮችን አስቀምጥ",
        "settings_saved": "ቅንብሮች በተሳካ ሁኔታ ተቀምጠዋል።",
    },
}

CATEGORY_LABELS: Dict[str, Dict[str, str]] = {
    "en": {c: c for c in CATEGORIES},
    "am": {
        "Work": "ስራ",
        "Personal": "የግል",
        "Health": "ጤና",
        "Finance": "ፋይናንስ",
        "Study": "ጥናት",
        "Meeting": "ስብሰባ",
    },
}

PRIORITY_LABELS: Dict[str, Dict[str, str]] = {
    "en": {"low": "Low", "medium": "Medium", "high": "High"},
    "am": {"low": "ዝቅተኛ", "medium": "መካከለኛ", "high": "ከፍተኛ"},
}

RECURRENCE_LABELS: Dict[str, Dict[str, str]] = {
    "en": {
        "daily": "Daily",
        "weekdays": "Weekdays",
        "weekly": "Weekly",
        "monthly": "Monthly",
        "none": "Once",
    },
    "am": {
        "daily": "በየቀኑ",
        "weekdays": "የስራ ቀናት",
        "weekly": "በየሳምንቱ",
        "monthly": "በየወሩ",
        "none": "አንድ ጊዜ",
    },
}

CHANNEL_LABELS: Dict[str, Dict[str, str]] = {
    "en": {"desktop": "Desktop", "voice": "Voice", "telegram": "Telegram", "email": "Email"},
    "am": {"desktop": "ኮምፒውተር", "voice": "ድምፅ", "telegram": "ቴሌግራም", "email": "ኢሜይል"},
}

STATUS_LABELS: Dict[str, Dict[str, str]] = {
    "en": {"sent": "Sent", "failed": "Failed", "skipped": "Skipped", "queued": "Queued (Offline)"},
    "am": {"sent": "ተልኳል", "failed": "አልተሳካም", "skipped": "ተዘሏል", "queued": "በተራ (Offline)"},
}

WEEKDAYS_SHORT: Dict[str, Tuple[str, ...]] = {
    "en": ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"),
    "am": ("ሰኞ", "ማክ", "ረቡ", "ሐሙ", "ዓር", "ቅዳ", "እሁ"),
}

WEEKDAYS_FULL: Dict[str, Tuple[str, ...]] = {
    "en": ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"),
    "am": ("ሰኞ", "ማክሰኞ", "ረቡዕ", "ሐሙስ", "ዓርብ", "ቅዳሜ", "እሁድ"),
}

MONTHS_FULL: Dict[str, Tuple[str, ...]] = {
    "en": (
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
    ),
    "am": (
        "ጃንዋሪ", "ፌብሩዋሪ", "ማርች", "ኤፕሪል", "ሜይ", "ጁን",
        "ጁላይ", "ኦገስት", "ሴፕቴምበር", "ኦክቶበር", "ኖቬምበር", "ዲሴምበር",
    ),
}

CHANNEL_SHORT: Dict[str, Dict[str, str]] = {
    "en": {"voice": "V", "desktop": "D", "telegram": "TG", "email": "EM"},
    "am": {"voice": "ድምፅ", "desktop": "ኮም", "telegram": "ቴሌ", "email": "ኢሜ"},
}


def format_localized_date(dt: datetime.datetime, lang: str) -> str:
    """Format weekday, month, day, and year reliably in English or Amharic."""
    w_list = WEEKDAYS_FULL.get(lang, WEEKDAYS_FULL["en"])
    m_list = MONTHS_FULL.get(lang, MONTHS_FULL["en"])
    wd = w_list[dt.weekday()]
    mo = m_list[dt.month - 1]
    return f"{wd}፣ {mo} {dt.day}, {dt.year}" if lang == "am" else f"{wd}, {mo[:3]} {dt.day:02d}, {dt.year}"


def tr(lang: str, key: str) -> str:
    """Return localized UI text for English or Amharic."""
    table = TRANSLATIONS.get(lang, TRANSLATIONS["en"])
    return table.get(key, TRANSLATIONS["en"].get(key, key))


# ==============================================================================
# 3. SECURITY & HELPERS (SALTED SCRYPT HASHING, RECURRENCE, QUIET HOURS)
# ==============================================================================

class NetworkMonitor:
    """Lightweight cached internet connectivity checker (pure stdlib socket)."""

    _lock = threading.Lock()
    _last_check: float = 0.0
    _last_result: bool = False
    CACHE_SECONDS = 12.0

    @classmethod
    def is_online(cls, timeout: float = 1.5, force: bool = False) -> bool:
        now = time.monotonic()
        with cls._lock:
            if not force and (now - cls._last_check) < cls.CACHE_SECONDS:
                return cls._last_result
        online = False
        for host, port in (("1.1.1.1", 53), ("8.8.8.8", 53)):
            try:
                with socket.create_connection((host, port), timeout=timeout):
                    online = True
                    break
            except OSError:
                continue
        with cls._lock:
            cls._last_check = time.monotonic()
            cls._last_result = online
        return online

    @staticmethod
    def is_transient_error(message: str) -> bool:
        low = message.lower()
        return any(
            tok in low
            for tok in (
                "unreachable",
                "timed out",
                "timeout",
                "temporary failure",
                "name or service not known",
                "getaddrinfo failed",
                "network is unreachable",
                "connection reset",
                "connection refused",
                "connection aborted",
                "nodename nor servname",
                "offline",
            )
        )


class PasswordHasher:
    """Hashes and verifies passwords with per-user random salt using scrypt."""

    @staticmethod
    def hash_password(password: str) -> str:
        salt = secrets.token_hex(16)
        derived = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt.encode("utf-8"),
            n=16384,
            r=8,
            p=1,
            dklen=64,
        ).hex()
        return f"{salt}:{derived}"

    @staticmethod
    def verify_password(password: str, stored_hash: str) -> bool:
        try:
            salt, expected_hex = stored_hash.split(":", 1)
            actual = hashlib.scrypt(
                password.encode("utf-8"),
                salt=salt.encode("utf-8"),
                n=16384,
                r=8,
                p=1,
                dklen=64,
            )
            expected = bytes.fromhex(expected_hex)
            return hmac.compare_digest(actual, expected)
        except Exception:
            return False


def detect_smtp_server(email_address: str) -> Optional[Tuple[str, int, bool]]:
    """Auto-detect common SMTP host, port, and SSL setting from email domain."""
    if "@" not in email_address:
        return None
    domain = email_address.strip().lower().split("@", 1)[1]
    if domain in ("gmail.com", "googlemail.com"):
        return ("smtp.gmail.com", 587, False)
    if domain in ("outlook.com", "hotmail.com", "live.com", "office365.com"):
        return ("smtp.office365.com", 587, False)
    if domain in ("yahoo.com", "ymail.com"):
        return ("smtp.mail.yahoo.com", 465, True)
    if domain in ("icloud.com", "me.com", "mac.com"):
        return ("smtp.mail.me.com", 587, False)
    return None


def next_recurrence_date(due_date: str, recurrence: str) -> Optional[str]:
    """Compute the next YYYY-MM-DD date for a recurring task."""
    if recurrence == "none":
        return None
    try:
        dt = datetime.datetime.strptime(due_date, "%Y-%m-%d").date()
    except ValueError:
        return None

    if recurrence == "daily":
        dt += datetime.timedelta(days=1)
    elif recurrence == "weekdays":
        dt += datetime.timedelta(days=1)
        while dt.weekday() >= 5:  # 5=Sat, 6=Sun
            dt += datetime.timedelta(days=1)
    elif recurrence == "weekly":
        dt += datetime.timedelta(days=7)
    elif recurrence == "monthly":
        month = dt.month + 1
        year = dt.year
        if month > 12:
            month = 1
            year += 1
        last_day = calendar.monthrange(year, month)[1]
        dt = datetime.date(year, month, min(dt.day, last_day))
    else:
        return None
    return dt.strftime("%Y-%m-%d")


def is_within_quiet_hours(enabled: bool, start_hhmm: str, end_hhmm: str, now: datetime.datetime) -> bool:
    """Return True if current local time falls inside the quiet-hours window."""
    if not enabled:
        return False
    try:
        sh, sm = map(int, start_hhmm.split(":"))
        eh, em = map(int, end_hhmm.split(":"))
    except ValueError:
        return False
    cur = now.hour * 60 + now.minute
    start = sh * 60 + sm
    end = eh * 60 + em
    if start == end:
        return False
    if start < end:
        return start <= cur < end
    return cur >= start or cur < end


def parse_due_datetime(due_date: str, due_time: str) -> Optional[datetime.datetime]:
    """Parse YYYY-MM-DD and HH:MM strings into a local datetime."""
    try:
        return datetime.datetime.strptime(f"{due_date} {due_time}", "%Y-%m-%d %H:%M")
    except ValueError:
        return None


def mask_secret(value: str) -> str:
    """Mask saved tokens/passwords before showing them in logs or UI."""
    if not value:
        return ""
    if len(value) <= 8:
        return "••••••••"
    return f"{value[:4]}••••{value[-4:]}"


def format_reminder_text(title: str, due_date: str, due_time: str, lang: str) -> str:
    """Format spoken/written reminder text naturally in Amharic or English for any task."""
    clean_title = " ".join(title.strip().split())
    if not clean_title:
        return "ማሳሰቢያ፡ የተመደበው ሰዓት ደርሷል።" if lang == "am" else "Reminder: It is time for your scheduled task."

    if lang == "am":
        # Avoid repeating the prefix if the user already wrote a full reminder phrase
        if any(k in clean_title for k in ("ሰዓቱ ስለደረሰ", "አሁን ሂድ", "በግዜ ሂድ")):
            return clean_title if clean_title.endswith(("።", "!", ".")) else f"{clean_title}።"

        # Trim trailing Ethiopic/ASCII punctuation for clean conjugation
        core = clean_title.rstrip("።.!?,;:")

        # 1) Play / sports phrases (e.g. "ኳስ እጫወታለሁ" / "ኳስ እጫወታለው" / "ኳስ")
        play_match = re.sub(r"\s*(?:እጫወታለ[ሁው]|ልጫወት|መጫወት|ለመጫወት)$", "", core).strip()
        if ("እጫወታለ" in core or "ልጫወት" in core or "መጫወት" in core or "ኳስ" in core):
            subject = play_match or "ጨዋታ"
            return f"ማሳሰቢያ፡ {subject} ለመጫወት ሰዓቱ ስለደረሰ በግዜ ሂድ።"

        # 2) Common Amharic first-person / infinitive verbs -> natural imperative command
        imperative_rules = (
            (r"\s*(?:እበላለ[ሁው]|ልብላ|መብላት|ለመብላት)$", "ብላ"),
            (r"\s*(?:እጠጣለ[ሁው]|ልጠጣ|መጠጣት|ለመጠጣት)$", "ጠጣ"),
            (r"\s*(?:አነባለ[ሁው]|ላንብብ|ማንበብ|ለማንበብ)$", "አንብብ"),
            (r"\s*(?:አጠናለ[ሁው]|ላጥና|ማጥናት|ለማጥናት)$", "አጥና"),
            (r"\s*(?:እተኛለ[ሁው]|ልተኛ|መተኛት|ለመተኛት)$", "ተኛ"),
            (r"\s*(?:እነሳለ[ሁው]|ልነሳ|መነሳት|ለመነሳት)$", "ተነስ"),
            (r"\s*(?:እጸልያለ[ሁው]|ልጸልይ|መጸለይ|ለመጸለይ)$", "ጸልይ"),
            (r"\s*(?:እሰግዳለ[ሁው]|ልስገድ|መስገድ|ለመስገድ)$", "ስገድ"),
            (r"\s*(?:እወስዳለ[ሁው]|ልውሰድ|መውሰድ|ለመውሰድ)$", "ውሰድ"),
            (r"\s*(?:እታጠባለ[ሁው]|ልታጠብ|መታጠብ|ለመታጠብ)$", "ታጠብ"),
            (r"\s*(?:እጽፋለ[ሁው]|ልጻፍ|መጻፍ|ለመጻፍ)$", "ጻፍ"),
            (r"\s*(?:እመለሳለ[ሁው]|ልመለስ|መመለስ|ለመመለስ)$", "ተመለስ"),
            (r"\s*(?:እገዛለ[ሁው]|ልግዛ|መግዛት|ለመግዛት)$", "ግዛ"),
            (r"\s*(?:እደውላለ[ሁው]|ልደውል|መደወል|ለመደወል)$", "ደውል"),
            (r"\s*(?:አዘጋጃለ[ሁው]|ላዘጋጅ|ማዘጋጀት|ለማዘጋጀት)$", "አዘጋጅ"),
            (r"\s*(?:አጸዳለ[ሁው]|ላጽዳ|ማጽዳት|ለማጽዳት)$", "አጽዳ"),
            (r"\s*(?:እማራለ[ሁው]|ልማር|መማር|ለመማር)$", "ተማር"),
            (r"\s*(?:እገናኛለ[ሁው]|ልገናኝ|መገናኘት|ለመገናኘት)$", "ተገናኝ"),
            (r"\s*(?:እለማመዳለ[ሁው]|ልለማመድ|መለማመድ|ለመለማመድ)$", "ተለማመድ"),
            (r"\s*(?:እሰራለ[ሁው]|ልስራ|መስራት|ለመስራት)$", "ስራ"),
        )
        for pattern, cmd in imperative_rules:
            if re.search(pattern, core):
                prefix = re.sub(pattern, "", core).strip()
                if cmd == "ስራ" and any(w in prefix for w in ("ስፖርት", "ጂም", "ልምምድ")):
                    return f"ማሳሰቢያ፡ {prefix} ለመስራት ሰዓቱ ስለደረሰ በግዜ ሂድ።"
                phrase = f"{prefix} {cmd}".strip()
                return f"ማሳሰቢያ፡ ሰዓቱ ስለደረሰ አሁን ሂድ {phrase}።"

        # 3) Run / Go / Have-to phrases
        if re.search(r"\s*(?:እሮጣለ[ሁው]|ልሮጥ|መሮጥ|ለመሮጥ)$", core):
            prefix = re.sub(r"\s*(?:እሮጣለ[ሁው]|ልሮጥ|መሮጥ|ለመሮጥ)$", "", core).strip()
            target = f"{prefix} ለመሮጥ".strip()
            return f"ማሳሰቢያ፡ {target} ሰዓቱ ስለደረሰ በግዜ ሂድ።"

        if re.search(r"\s*(?:እሄዳለ[ሁው]|ልሂድ|መሄድ|ለመሄድ)$", core):
            prefix = re.sub(r"\s*(?:እሄዳለ[ሁው]|ልሂድ|መሄድ|ለመሄድ)$", "", core).strip()
            target = f"ወደ {prefix} ለመሄድ" if prefix and not prefix.startswith("ወደ") else f"{prefix} ለመሄድ".strip()
            return f"ማሳሰቢያ፡ {target} ሰዓቱ ስለደረሰ በግዜ ሂድ።"

        if re.search(r"\s*አለብኝ$", core):
            prefix = re.sub(r"\s*አለብኝ$", "", core).strip()
            if prefix:
                return f"ማሳሰቢያ፡ {prefix} ሰዓቱ ስለደረሰ በግዜ ሂድ።"

        # 4) Short meal nouns (e.g. "ምሳ", "ቁርስ", "እራት")
        if core in ("ምሳ", "ቁርስ", "እራት", "ምግብ") or re.fullmatch(r"(?:ምሳ|ቁርስ|እራት|ምግብ)\s+በግዜ", core):
            return f"ማሳሰቢያ፡ ሰዓቱ ስለደረሰ አሁን ሂድ {core} ብላ።"

        # 5) General natural Amharic reminder
        return f"ማሳሰቢያ፡ {core} ሰዓቱ ስለደረሰ በግዜ ሂድ።"

    # English: convert common first-person prefixes to a clean action reminder
    core_en = clean_title.rstrip(".!?")
    stripped = re.sub(
        r"^(?:i\s+will|i'll|i\s+am\s+going\s+to|i'm\s+going\s+to|i\s+need\s+to|i\s+have\s+to|i\s+want\s+to|go\s+to)\s+",
        "",
        core_en,
        flags=re.IGNORECASE,
    ).strip()
    action_en = stripped or core_en
    return f"Reminder: It's time to {action_en} — go on time!" if re.match(r"^(?:play|eat|drink|read|study|work|sleep|pray|run|go|take|write|call|buy|clean|learn|meet|practice|exercise|cook|walk|attend)\b", action_en, flags=re.IGNORECASE) else f"Reminder: It's time for {action_en} — go on time!"


# ==============================================================================
# 4. SQLITE3 DATABASE MANAGER (PER-USER ISOLATED, ZERO SAMPLE DATA)
# ==============================================================================

class DatabaseManager:
    """Thread-safe SQLite3 persistence layer with strict per-user data isolation."""

    def __init__(self, db_path: Path = DB_PATH) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self._conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        with self._lock:
            self._conn.execute("PRAGMA foreign_keys = ON;")
            self._create_schema()

    def _create_schema(self) -> None:
        self._conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS user_settings (
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                key TEXT NOT NULL,
                value TEXT NOT NULL,
                PRIMARY KEY (user_id, key)
            );

            CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                category TEXT NOT NULL DEFAULT 'Work',
                priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
                status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
                due_date TEXT NOT NULL,
                due_time TEXT NOT NULL,
                reminder_minutes INTEGER NOT NULL DEFAULT 5,
                recurrence TEXT NOT NULL DEFAULT 'daily'
                    CHECK (recurrence IN ('none', 'daily', 'weekdays', 'weekly', 'monthly')),
                voice_enabled INTEGER NOT NULL DEFAULT 1,
                notify_desktop INTEGER NOT NULL DEFAULT 1,
                notify_telegram INTEGER NOT NULL DEFAULT 0,
                notify_email INTEGER NOT NULL DEFAULT 0,
                notified_at TEXT,
                snoozed_until TEXT,
                completed_at TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS notes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                content TEXT NOT NULL DEFAULT '',
                task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
                pinned INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS notifications_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
                task_title TEXT NOT NULL,
                channel TEXT NOT NULL CHECK (channel IN ('desktop', 'voice', 'telegram', 'email')),
                status TEXT NOT NULL CHECK (status IN ('sent', 'failed', 'skipped', 'queued')),
                message TEXT NOT NULL,
                error_detail TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS outbox_queue (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
                task_title TEXT NOT NULL,
                channel TEXT NOT NULL CHECK (channel IN ('telegram', 'email')),
                message TEXT NOT NULL,
                payload_json TEXT NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0,
                max_attempts INTEGER NOT NULL DEFAULT 24,
                next_retry_at TEXT NOT NULL,
                last_error TEXT,
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_tasks_user_due ON tasks(user_id, due_date, due_time);
            CREATE INDEX IF NOT EXISTS idx_notes_user ON notes(user_id);
            CREATE INDEX IF NOT EXISTS idx_logs_user_created ON notifications_log(user_id, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_outbox_retry ON outbox_queue(next_retry_at);
            """
        )
        # Gracefully upgrade older notifications_log tables to allow status='queued'
        row = self._conn.execute(
            "SELECT sql FROM sqlite_master WHERE type='table' AND name='notifications_log'"
        ).fetchone()
        if row and row[0] and "'queued'" not in str(row[0]):
            self._conn.executescript(
                """
                PRAGMA foreign_keys = OFF;
                CREATE TABLE notifications_log_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
                    task_title TEXT NOT NULL,
                    channel TEXT NOT NULL CHECK (channel IN ('desktop', 'voice', 'telegram', 'email')),
                    status TEXT NOT NULL CHECK (status IN ('sent', 'failed', 'skipped', 'queued')),
                    message TEXT NOT NULL,
                    error_detail TEXT,
                    created_at TEXT NOT NULL
                );
                INSERT INTO notifications_log_new
                    (id, user_id, task_id, task_title, channel, status, message, error_detail, created_at)
                SELECT id, user_id, task_id, task_title, channel, status, message, error_detail, created_at
                FROM notifications_log;
                DROP TABLE notifications_log;
                ALTER TABLE notifications_log_new RENAME TO notifications_log;
                CREATE INDEX IF NOT EXISTS idx_logs_user_created ON notifications_log(user_id, created_at DESC);
                PRAGMA foreign_keys = ON;
                """
            )
        self._conn.commit()

    def close(self) -> None:
        with self._lock:
            self._conn.close()

    # ---------- USERS ----------

    def create_user(self, name: str, email: str, password: str, language: str = "en") -> Dict[str, Any]:
        clean_email = email.strip().lower()
        now_iso = datetime.datetime.now().isoformat(timespec="seconds")
        pw_hash = PasswordHasher.hash_password(password)
        with self._lock:
            existing = self._conn.execute(
                "SELECT id FROM users WHERE email = ?", (clean_email,)
            ).fetchone()
            if existing:
                raise ValueError("EMAIL_EXISTS")
            cur = self._conn.execute(
                "INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)",
                (name.strip(), clean_email, pw_hash, now_iso),
            )
            user_id = int(cur.lastrowid)
            is_owner = clean_email == OWNER_EMAIL
            defaults = dict(DEFAULT_USER_SETTINGS)
            defaults["language"] = language if language in ("en", "am") else "en"
            defaults["email_enabled"] = True
            defaults["email_recipient"] = OWNER_EMAIL if is_owner else clean_email
            if is_owner:
                defaults["telegram_enabled"] = True
                defaults["telegram_chat_id"] = OWNER_TELEGRAM_CHAT_ID
            detected = detect_smtp_server(defaults["email_recipient"])
            if detected:
                defaults["smtp_host"], defaults["smtp_port"], defaults["smtp_secure"] = detected
            for k, v in defaults.items():
                self._conn.execute(
                    "INSERT INTO user_settings (user_id, key, value) VALUES (?, ?, ?)",
                    (user_id, k, json.dumps(v)),
                )
            self._conn.commit()
            return self.get_user_by_id(user_id)  # type: ignore

    def authenticate_user(self, email: str, password: str) -> Optional[Dict[str, Any]]:
        clean_email = email.strip().lower()
        with self._lock:
            row = self._conn.execute(
                "SELECT id, name, email, password_hash, created_at FROM users WHERE email = ?",
                (clean_email,),
            ).fetchone()
        if not row:
            return None
        if not PasswordHasher.verify_password(password, row["password_hash"]):
            return None
        return {
            "id": int(row["id"]),
            "name": row["name"],
            "email": row["email"],
            "created_at": row["created_at"],
        }

    def get_user_by_id(self, user_id: int) -> Optional[Dict[str, Any]]:
        with self._lock:
            row = self._conn.execute(
                "SELECT id, name, email, created_at FROM users WHERE id = ?",
                (user_id,),
            ).fetchone()
        return dict(row) if row else None

    # ---------- SETTINGS (PER-USER + ENV FALLBACK) ----------

    def get_settings(self, user_id: int, include_env_fallback: bool = True) -> Dict[str, Any]:
        result = dict(DEFAULT_USER_SETTINGS)
        with self._lock:
            rows = self._conn.execute(
                "SELECT key, value FROM user_settings WHERE user_id = ?", (user_id,)
            ).fetchall()
        for row in rows:
            k = row["key"]
            if k in DEFAULT_USER_SETTINGS:
                try:
                    result[k] = json.loads(row["value"])
                except json.JSONDecodeError:
                    pass
        if include_env_fallback:
            if not result["telegram_bot_token"] and os.getenv("TELEGRAM_BOT_TOKEN"):
                result["telegram_bot_token"] = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
            if not result["smtp_host"] and os.getenv("SMTP_HOST"):
                result["smtp_host"] = os.getenv("SMTP_HOST", "").strip()
                result["smtp_port"] = int(os.getenv("SMTP_PORT", "587"))
                result["smtp_secure"] = result["smtp_port"] == 465
            if not result["smtp_user"] and os.getenv("SMTP_USER"):
                result["smtp_user"] = os.getenv("SMTP_USER", "").strip()
            if not result["smtp_pass"] and os.getenv("SMTP_PASS"):
                result["smtp_pass"] = os.getenv("SMTP_PASS", "").strip()
            if not result["smtp_from"] and os.getenv("SMTP_FROM"):
                result["smtp_from"] = os.getenv("SMTP_FROM", "").strip()
        return result

    def update_settings(self, user_id: int, patch: Dict[str, Any]) -> Dict[str, Any]:
        current = self.get_settings(user_id, include_env_fallback=False)
        for k, v in patch.items():
            if k not in DEFAULT_USER_SETTINGS:
                continue
            if k in ("telegram_bot_token", "smtp_pass") and isinstance(v, str) and not v.strip():
                continue  # Keep previously saved secret when input left blank
            current[k] = v.strip() if isinstance(v, str) else v
        is_gmail_acct = (
            "gmail.com" in str(current.get("smtp_host", "")).lower()
            or "googlemail.com" in str(current.get("smtp_host", "")).lower()
            or str(current.get("smtp_user", "")).lower().endswith(("@gmail.com", "@googlemail.com"))
        )
        if is_gmail_acct and current.get("smtp_pass"):
            current["smtp_pass"] = "".join(str(current["smtp_pass"]).split())
        with self._lock:
            for k, v in current.items():
                self._conn.execute(
                    """INSERT INTO user_settings (user_id, key, value) VALUES (?, ?, ?)
                       ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value""",
                    (user_id, k, json.dumps(v)),
                )
            self._conn.commit()
        return self.get_settings(user_id, include_env_fallback=True)

    # ---------- TASKS ----------

    def list_tasks(self, user_id: int) -> List[Dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                """SELECT * FROM tasks WHERE user_id = ?
                   ORDER BY status ASC, due_date ASC, due_time ASC, id DESC""",
                (user_id,),
            ).fetchall()
        return [dict(r) for r in rows]

    def list_all_pending_for_scheduler(self) -> List[Dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                """SELECT * FROM tasks
                   WHERE status = 'pending' AND notified_at IS NULL
                   ORDER BY due_date ASC, due_time ASC"""
            ).fetchall()
        return [dict(r) for r in rows]

    def get_task(self, task_id: int, user_id: int) -> Optional[Dict[str, Any]]:
        with self._lock:
            row = self._conn.execute(
                "SELECT * FROM tasks WHERE id = ? AND user_id = ?", (task_id, user_id)
            ).fetchone()
        return dict(row) if row else None

    def create_task(self, user_id: int, data: Dict[str, Any]) -> Dict[str, Any]:
        now_iso = datetime.datetime.now().isoformat(timespec="seconds")
        with self._lock:
            cur = self._conn.execute(
                """INSERT INTO tasks (
                    user_id, title, description, category, priority, status,
                    due_date, due_time, reminder_minutes, recurrence,
                    voice_enabled, notify_desktop, notify_telegram, notify_email,
                    notified_at, snoozed_until, completed_at, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?, ?)""",
                (
                    user_id,
                    str(data["title"]).strip(),
                    str(data.get("description", "")).strip(),
                    str(data.get("category", "Work")).strip() or "Work",
                    data.get("priority", "medium"),
                    data["due_date"],
                    data["due_time"],
                    max(0, min(1440, int(data.get("reminder_minutes", 5)))),
                    data.get("recurrence", "daily"),
                    1 if data.get("voice_enabled", True) else 0,
                    1 if data.get("notify_desktop", True) else 0,
                    1 if data.get("notify_telegram", False) else 0,
                    1 if data.get("notify_email", False) else 0,
                    now_iso,
                    now_iso,
                ),
            )
            task_id = int(cur.lastrowid)
            self._conn.commit()
        return self.get_task(task_id, user_id)  # type: ignore

    def update_task(self, task_id: int, user_id: int, patch: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        existing = self.get_task(task_id, user_id)
        if not existing:
            return None
        now_iso = datetime.datetime.now().isoformat(timespec="seconds")
        schedule_changed = (
            ("due_date" in patch and patch["due_date"] != existing["due_date"])
            or ("due_time" in patch and patch["due_time"] != existing["due_time"])
            or ("reminder_minutes" in patch and int(patch["reminder_minutes"]) != int(existing["reminder_minutes"]))
        )
        next_status = patch.get("status", existing["status"])
        completed_at = patch.get(
            "completed_at",
            now_iso if next_status == "completed" and not existing["completed_at"] else (None if next_status == "pending" else existing["completed_at"]),
        )
        notified_at = patch["notified_at"] if "notified_at" in patch else (None if schedule_changed else existing["notified_at"])
        snoozed_until = patch["snoozed_until"] if "snoozed_until" in patch else (None if schedule_changed else existing["snoozed_until"])

        with self._lock:
            self._conn.execute(
                """UPDATE tasks SET
                    title=?, description=?, category=?, priority=?, status=?,
                    due_date=?, due_time=?, reminder_minutes=?, recurrence=?,
                    voice_enabled=?, notify_desktop=?, notify_telegram=?, notify_email=?,
                    notified_at=?, snoozed_until=?, completed_at=?, updated_at=?
                   WHERE id=? AND user_id=?""",
                (
                    str(patch.get("title", existing["title"])).strip(),
                    str(patch.get("description", existing["description"])).strip(),
                    str(patch.get("category", existing["category"])).strip() or "Work",
                    patch.get("priority", existing["priority"]),
                    next_status,
                    patch.get("due_date", existing["due_date"]),
                    patch.get("due_time", existing["due_time"]),
                    max(0, min(1440, int(patch.get("reminder_minutes", existing["reminder_minutes"])))),
                    patch.get("recurrence", existing["recurrence"]),
                    1 if patch.get("voice_enabled", existing["voice_enabled"]) else 0,
                    1 if patch.get("notify_desktop", existing["notify_desktop"]) else 0,
                    1 if patch.get("notify_telegram", existing["notify_telegram"]) else 0,
                    1 if patch.get("notify_email", existing["notify_email"]) else 0,
                    notified_at,
                    snoozed_until,
                    completed_at,
                    now_iso,
                    task_id,
                    user_id,
                ),
            )
            self._conn.commit()
        return self.get_task(task_id, user_id)

    def delete_task(self, task_id: int, user_id: int) -> bool:
        with self._lock:
            cur = self._conn.execute("DELETE FROM tasks WHERE id = ? AND user_id = ?", (task_id, user_id))
            self._conn.commit()
            return cur.rowcount > 0

    def toggle_complete_task(self, task_id: int, user_id: int) -> Tuple[Optional[Dict[str, Any]], Optional[Dict[str, Any]]]:
        task = self.get_task(task_id, user_id)
        if not task:
            return None, None
        next_status = "pending" if task["status"] == "completed" else "completed"
        updated = self.update_task(task_id, user_id, {"status": next_status})
        spawned = None
        if next_status == "completed" and task["recurrence"] != "none":
            nxt_date = next_recurrence_date(task["due_date"], task["recurrence"])
            if nxt_date and not self._task_occurrence_exists(user_id, task["title"], nxt_date, task["due_time"], task_id):
                spawned = self.create_task(
                    user_id,
                    {
                        "title": task["title"],
                        "description": task["description"],
                        "category": task["category"],
                        "priority": task["priority"],
                        "due_date": nxt_date,
                        "due_time": task["due_time"],
                        "reminder_minutes": task["reminder_minutes"],
                        "recurrence": task["recurrence"],
                        "voice_enabled": bool(task["voice_enabled"]),
                        "notify_desktop": bool(task["notify_desktop"]),
                        "notify_telegram": bool(task["notify_telegram"]),
                        "notify_email": bool(task["notify_email"]),
                    },
                )
        return updated, spawned

    def _task_occurrence_exists(self, user_id: int, title: str, due_date: str, due_time: str, exclude_id: int) -> bool:
        with self._lock:
            row = self._conn.execute(
                """SELECT id FROM tasks
                   WHERE user_id = ? AND status = 'pending' AND title = ?
                     AND due_date = ? AND due_time = ? AND id != ?""",
                (user_id, title, due_date, due_time, exclude_id),
            ).fetchone()
        return row is not None

    def snooze_task(self, task_id: int, user_id: int, minutes: int) -> Optional[Dict[str, Any]]:
        until = (datetime.datetime.now() + datetime.timedelta(minutes=minutes)).isoformat(timespec="seconds")
        return self.update_task(task_id, user_id, {"status": "pending", "notified_at": None, "snoozed_until": until})

    # ---------- NOTES ----------

    def list_notes(self, user_id: int) -> List[Dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                """SELECT n.*, t.title AS task_title
                   FROM notes n
                   LEFT JOIN tasks t ON n.task_id = t.id AND t.user_id = n.user_id
                   WHERE n.user_id = ?
                   ORDER BY n.pinned DESC, n.updated_at DESC, n.id DESC""",
                (user_id,),
            ).fetchall()
        return [dict(r) for r in rows]

    def create_note(self, user_id: int, title: str, content: str = "", task_id: Optional[int] = None, pinned: bool = False) -> Dict[str, Any]:
        now_iso = datetime.datetime.now().isoformat(timespec="seconds")
        with self._lock:
            cur = self._conn.execute(
                "INSERT INTO notes (user_id, title, content, task_id, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (user_id, title.strip() or "Untitled Note", content, task_id, 1 if pinned else 0, now_iso, now_iso),
            )
            nid = int(cur.lastrowid)
            self._conn.commit()
            row = self._conn.execute("SELECT * FROM notes WHERE id = ? AND user_id = ?", (nid, user_id)).fetchone()
        return dict(row)

    def update_note(self, note_id: int, user_id: int, patch: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        with self._lock:
            row = self._conn.execute("SELECT * FROM notes WHERE id = ? AND user_id = ?", (note_id, user_id)).fetchone()
            if not row:
                return None
            now_iso = datetime.datetime.now().isoformat(timespec="seconds")
            self._conn.execute(
                "UPDATE notes SET title=?, content=?, task_id=?, pinned=?, updated_at=? WHERE id=? AND user_id=?",
                (
                    str(patch.get("title", row["title"])).strip() or "Untitled Note",
                    patch.get("content", row["content"]),
                    patch.get("task_id", row["task_id"]),
                    1 if patch.get("pinned", row["pinned"]) else 0,
                    now_iso,
                    note_id,
                    user_id,
                ),
            )
            self._conn.commit()
            updated = self._conn.execute("SELECT * FROM notes WHERE id = ? AND user_id = ?", (note_id, user_id)).fetchone()
        return dict(updated) if updated else None

    def delete_note(self, note_id: int, user_id: int) -> bool:
        with self._lock:
            cur = self._conn.execute("DELETE FROM notes WHERE id = ? AND user_id = ?", (note_id, user_id))
            self._conn.commit()
            return cur.rowcount > 0

    # ---------- NOTIFICATION LOG ----------

    def add_log(
        self,
        user_id: int,
        task_id: Optional[int],
        task_title: str,
        channel: str,
        status: str,
        message: str,
        error_detail: Optional[str] = None,
    ) -> None:
        now_iso = datetime.datetime.now().isoformat(timespec="seconds")
        with self._lock:
            self._conn.execute(
                """INSERT INTO notifications_log
                   (user_id, task_id, task_title, channel, status, message, error_detail, created_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (user_id, task_id, task_title, channel, status, message, error_detail, now_iso),
            )
            self._conn.commit()

    def list_logs(self, user_id: int, limit: int = 150) -> List[Dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                "SELECT * FROM notifications_log WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ?",
                (user_id, limit),
            ).fetchall()
        return [dict(r) for r in rows]

    def clear_logs(self, user_id: int) -> None:
        with self._lock:
            self._conn.execute("DELETE FROM notifications_log WHERE user_id = ?", (user_id,))
            self._conn.commit()

    # ---------- OFFLINE OUTBOX QUEUE (AUTO-SYNC WHEN ONLINE) ----------

    def enqueue_outbox(
        self,
        user_id: int,
        task_id: Optional[int],
        task_title: str,
        channel: str,
        message: str,
        payload: Dict[str, Any],
        error_detail: Optional[str] = None,
    ) -> int:
        now_iso = datetime.datetime.now().isoformat(timespec="seconds")
        with self._lock:
            cur = self._conn.execute(
                """INSERT INTO outbox_queue
                   (user_id, task_id, task_title, channel, message, payload_json, attempts, next_retry_at, last_error, created_at)
                   VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)""",
                (user_id, task_id, task_title, channel, message, json.dumps(payload), now_iso, error_detail, now_iso),
            )
            self._conn.commit()
            return int(cur.lastrowid)

    def list_due_outbox(self, now_iso: Optional[str] = None) -> List[Dict[str, Any]]:
        cutoff = now_iso or datetime.datetime.now().isoformat(timespec="seconds")
        with self._lock:
            rows = self._conn.execute(
                "SELECT * FROM outbox_queue WHERE next_retry_at <= ? ORDER BY id ASC LIMIT 50",
                (cutoff,),
            ).fetchall()
        return [dict(r) for r in rows]

    def count_outbox(self, user_id: int) -> int:
        with self._lock:
            row = self._conn.execute(
                "SELECT COUNT(*) FROM outbox_queue WHERE user_id = ?",
                (user_id,),
            ).fetchone()
        return int(row[0]) if row else 0

    def delete_outbox_item(self, outbox_id: int) -> None:
        with self._lock:
            self._conn.execute("DELETE FROM outbox_queue WHERE id = ?", (outbox_id,))
            self._conn.commit()

    def mark_outbox_retry(self, outbox_id: int, attempts: int, error: str, next_retry_iso: str) -> None:
        with self._lock:
            self._conn.execute(
                "UPDATE outbox_queue SET attempts = ?, last_error = ?, next_retry_at = ? WHERE id = ?",
                (attempts, error, next_retry_iso, outbox_id),
            )
            self._conn.commit()


# ==============================================================================
# 5. NOTIFICATION SERVICES (TELEGRAM, EMAIL, DESKTOP, AMHARIC/ENGLISH VOICE)
# ==============================================================================

class TelegramService:
    """
    Modern Telegram Bot API client using Python stdlib urllib (zero extra packages).
    Note: Telegram's official security policy requires a Bot Token (free from @BotFather)
    to send messages to any numeric Chat ID such as 6818147683.
    """

    USER_AGENT = "DailyTaskReminder-Python/2.0"

    @staticmethod
    def _explain_error(code: int, description: str, lang: str = "en") -> str:
        low = description.lower()
        if code == 401 or "unauthorized" in low:
            return (
                "Bot Token ትክክል አይደለም ወይም ተሰርዟል። @BotFather ላይ ትክክለኛውን Token ኮፒ አድርገው Settings ውስጥ ያስገቡ።"
                if lang == "am"
                else "Invalid or revoked Bot Token (401). Copy the exact token from @BotFather into Settings."
            )
        if "chat not found" in low:
            return (
                "Chat ID አልተገኘም (chat not found)። መጀመሪያ Telegram ላይ የእርስዎን bot ከፍተው 'Start' (/start) ይጫኑና እንደገና ይሞክሩ።"
                if lang == "am"
                else "Chat not found (400). Open your bot in Telegram, press Start (/start), and make sure your Chat ID is correct."
            )
        if code == 403 or "blocked" in low:
            return (
                "ቦቱ በእርስዎ Telegram ተዘግቷል። Unblock አድርገው /start ይላኩ።"
                if lang == "am"
                else "Bot was blocked by the user (403). Unblock your bot in Telegram and send /start."
            )
        return description or (f"Telegram HTTP {code}")

    @classmethod
    def verify_bot(cls, bot_token: str, lang: str = "en") -> Tuple[bool, Optional[Dict[str, str]], str]:
        token = bot_token.strip()
        if not token:
            msg = (
                "Telegram Bot Token ገና አልተሞላም። @BotFather ላይ /newbot ብለው Token ወስደው እዚህ ያስገቡ (Chat ID 6818147683 ቀድሞ ተሞልቷል)።"
                if lang == "am"
                else "Telegram Bot Token is missing. Create a free bot at @BotFather (/newbot) and paste the token here."
            )
            return False, None, msg
        url = f"https://api.telegram.org/bot{token}/getMe"
        req = urllib.request.Request(url, headers={"User-Agent": cls.USER_AGENT}, method="GET")
        try:
            with urllib.request.urlopen(req, timeout=12) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            if data.get("ok") and isinstance(data.get("result"), dict):
                res = data["result"]
                uname = str(res.get("username", ""))
                first = str(res.get("first_name", "Bot"))
                info = {"username": uname, "name": first, "link": f"https://t.me/{uname}" if uname else ""}
                msg = (
                    f"ቦቱ ተረጋግጧል፦ {first} (@{uname})። መልእክት እንዲደርስዎ {info['link']} ላይ Start ይጫኑ።"
                    if lang == "am"
                    else f"Bot verified: {first} (@{uname}). Open {info['link']} and press Start once so reminders can arrive."
                )
                return True, info, msg
            return False, None, cls._explain_error(400, str(data.get("description", "")), lang)
        except urllib.error.HTTPError as err:
            try:
                body = json.loads(err.read().decode("utf-8"))
                return False, None, cls._explain_error(err.code, str(body.get("description", "")), lang)
            except Exception:
                return False, None, cls._explain_error(err.code, f"HTTP {err.code}", lang)
        except Exception as exc:
            msg = (
                f"Telegram ጋር መገናኘት አልተቻለም። ኢንተርኔትዎን ያረጋግጡ ({exc})"
                if lang == "am"
                else f"Telegram unreachable. Check your internet connection ({exc})."
            )
            return False, None, msg

    @staticmethod
    def format_task_card(task: Dict[str, Any], message: str, lang: str = "en") -> str:
        """Build a clean, HTML-safe modern Telegram reminder card."""
        brand = html.escape(tr(lang, "brand"))
        msg_esc = html.escape(message)
        title_esc = html.escape(str(task.get("title", "")))
        due_str = html.escape(f"{task.get('due_date', '')} · {task.get('due_time', '')}")
        rec_raw = str(task.get("recurrence", "none"))
        rec_lbl = html.escape(RECURRENCE_LABELS.get(lang, RECURRENCE_LABELS["en"]).get(rec_raw, rec_raw))
        desc = str(task.get("description", "")).strip()
        lines = [
            f"<b>{brand}</b>",
            "",
            f"<b>{msg_esc}</b>",
            "",
            f"<b>{'ተግባር' if lang == 'am' else 'Task'}:</b> {title_esc}",
            f"<b>{'ሰዓት' if lang == 'am' else 'Schedule'}:</b> {due_str}",
            f"<b>{'ድግግሞሽ' if lang == 'am' else 'Repeat'}:</b> {rec_lbl}",
        ]
        if desc:
            lines.append(f"<b>{'ዝርዝር' if lang == 'am' else 'Notes'}:</b> {html.escape(desc)}")
        return "\n".join(lines)

    @classmethod
    def send_message(
        cls,
        bot_token: str,
        chat_id: str,
        text: str,
        parse_mode: Optional[str] = None,
        lang: str = "en",
    ) -> Tuple[bool, str]:
        token = bot_token.strip()
        cid = chat_id.strip()
        if not token:
            msg = (
                "Telegram Bot Token አልተሞላም። Telegram በ Chat ID ብቻ መልእክት አይፈቅድም — ከ @BotFather አንድ ጊዜ ነጻ Bot Token አምጥተው Settings ውስጥ ያስቀምጡ።"
                if lang == "am"
                else "Telegram Bot Token is not configured. Telegram requires a free Bot Token from @BotFather once before sending to Chat ID " + (cid or OWNER_TELEGRAM_CHAT_ID) + "."
            )
            return False, msg
        if not cid:
            msg = "የ Telegram Chat ID አልተሞላም።" if lang == "am" else "Telegram Chat ID is missing."
            return False, msg

        url = f"https://api.telegram.org/bot{token}/sendMessage"
        body_dict: Dict[str, Any] = {
            "chat_id": cid,
            "text": text,
            "disable_web_page_preview": True,
        }
        if parse_mode:
            body_dict["parse_mode"] = parse_mode
        payload = json.dumps(body_dict).encode("utf-8")

        last_err = ""
        for attempt in range(2):
            req = urllib.request.Request(
                url,
                data=payload,
                headers={"Content-Type": "application/json", "User-Agent": cls.USER_AGENT},
                method="POST",
            )
            try:
                with urllib.request.urlopen(req, timeout=15) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                    if data.get("ok"):
                        ok_msg = (
                            f"መልእክት ወደ Telegram ({cid}) በተሳካ ሁኔታ ተልኳል።"
                            if lang == "am"
                            else f"Telegram notification delivered to {cid}."
                        )
                        return True, ok_msg
                    return False, cls._explain_error(400, str(data.get("description", "")), lang)
            except urllib.error.HTTPError as err:
                try:
                    body = json.loads(err.read().decode("utf-8"))
                    return False, cls._explain_error(err.code, str(body.get("description", "")), lang)
                except Exception:
                    return False, cls._explain_error(err.code, f"HTTP {err.code}", lang)
            except Exception as exc:
                last_err = str(exc)
                if attempt == 0:
                    time.sleep(0.8)
                    continue
        fail_msg = (
            f"Telegram ጋር መገናኘት አልተቻለም ({last_err})። ኢንተርኔትዎን ያረጋግጡ።"
            if lang == "am"
            else f"Telegram unreachable ({last_err}). Please check your internet connection."
        )
        return False, fail_msg

    @classmethod
    def find_chat_ids(cls, bot_token: str, lang: str = "en") -> Tuple[bool, List[Dict[str, str]], str]:
        token = bot_token.strip()
        if not token:
            msg = (
                "መጀመሪያ Bot Token ያስገቡ።"
                if lang == "am"
                else "Enter or configure a Bot Token first."
            )
            return False, [], msg
        url = f"https://api.telegram.org/bot{token}/getUpdates"
        req = urllib.request.Request(url, headers={"User-Agent": cls.USER_AGENT}, method="GET")
        try:
            with urllib.request.urlopen(req, timeout=12) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            if not data.get("ok"):
                return False, [], cls._explain_error(400, str(data.get("description", "")), lang)
            seen: Dict[str, Dict[str, str]] = {}
            for upd in reversed(data.get("result", [])):
                msg_obj = upd.get("message") or upd.get("edited_message") or {}
                chat = msg_obj.get("chat") or {}
                cid = str(chat.get("id", "")).strip()
                if not cid or cid in seen:
                    continue
                label = chat.get("first_name") or chat.get("title") or chat.get("username") or cid
                if chat.get("username"):
                    label = f"{label} (@{chat['username']})"
                seen[cid] = {"chat_id": cid, "label": label, "sample": str(msg_obj.get("text", ""))[:40]}
            chats = list(seen.values())
            if not chats:
                empty_msg = (
                    "ምንም መልእክት አልተገኘም። መጀመሪያ Telegram ላይ ለቦትዎ 'Hi' ወይም /start ይላኩ።"
                    if lang == "am"
                    else "No recent messages found. Send /start or 'Hi' to your bot on Telegram first."
                )
                return True, [], empty_msg
            found_msg = (
                f"{len(chats)} Chat ID ተገኝቷል።"
                if lang == "am"
                else f"Found {len(chats)} chat(s)."
            )
            return True, chats, found_msg
        except urllib.error.HTTPError as err:
            try:
                body = json.loads(err.read().decode("utf-8"))
                return False, [], cls._explain_error(err.code, str(body.get("description", "")), lang)
            except Exception:
                return False, [], cls._explain_error(err.code, f"HTTP {err.code}", lang)
        except Exception as exc:
            msg = (
                f"Telegram ጋር መገናኘት አልተቻለም ({exc})። ኢንተርኔትዎን ያረጋግጡ።"
                if lang == "am"
                else f"Failed to contact Telegram: {exc}"
            )
            return False, [], msg


class EmailService:
    """Real SMTP email sender using Python stdlib smtplib + EmailMessage."""

    @staticmethod
    def send_email(
        host: str,
        port: int,
        use_ssl: bool,
        user: str,
        password: str,
        sender: str,
        recipient: str,
        subject: str,
        body: str,
        lang: str = "en",
    ) -> Tuple[bool, str]:
        if not recipient.strip():
            return (
                False,
                "የመቀበያ ኢሜይል አድራሻ አልተሞላም።"
                if lang == "am"
                else "Recipient email address is missing.",
            )
        if not host.strip():
            detected = detect_smtp_server(user or recipient)
            if detected:
                host, port, use_ssl = detected
        clean_host = host.strip()
        clean_user = user.strip()
        is_gmail = (
            "gmail.com" in clean_host.lower()
            or "googlemail.com" in clean_host.lower()
            or clean_user.lower().endswith(("@gmail.com", "@googlemail.com"))
        )
        # Google shows 16-char App Passwords with spaces ("xxxx xxxx xxxx xxxx"); strip them
        clean_pass = "".join(password.split()) if is_gmail else password.strip()

        if not clean_host or not clean_user or not clean_pass:
            return (
                False,
                "የኢሜይል መግቢያ (ላኪ ኢሜይል እና 16-ፊደል App Password) ያስፈልጋል።"
                if lang == "am"
                else "Mail server login (sender email + 16-character App Password) is required.",
            )

        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = sender.strip() or clean_user
        msg["To"] = recipient.strip()
        msg.set_content(body)

        try:
            ctx = ssl.create_default_context()
            port_num = int(port)
            if use_ssl or port_num == 465:
                with smtplib.SMTP_SSL(clean_host, port_num, timeout=15, context=ctx) as server:
                    server.ehlo()
                    server.login(clean_user, clean_pass)
                    server.send_message(msg)
            else:
                with smtplib.SMTP(clean_host, port_num, timeout=15) as server:
                    server.ehlo()
                    server.starttls(context=ctx)
                    server.ehlo()
                    server.login(clean_user, clean_pass)
                    server.send_message(msg)
            return (
                True,
                f"ኢሜይል ወደ {recipient.strip()} በተሳካ ሁኔታ ተልኳል።"
                if lang == "am"
                else f"Email sent to {recipient.strip()}.",
            )
        except smtplib.SMTPAuthenticationError:
            return (
                False,
                "Gmail መግቢያውን ውድቅ አድርጎታል (535 BadCredentials)። መደበኛ የይለፍ ቃል አይሰራም — "
                "2-Step Verification አብርተው ከ https://myaccount.google.com/apppasswords "
                "16-ፊደል App Password ፈጥረው እዚህ ያስገቡ።"
                if lang == "am"
                else "Gmail rejected login (535 BadCredentials). Regular Gmail passwords do not work: "
                "enable 2-Step Verification, create a 16-character App Password at "
                "https://myaccount.google.com/apppasswords, and paste it here.",
            )
        except Exception as exc:
            return (
                False,
                f"ኢሜይል መላክ አልተሳካም፦ {exc}" if lang == "am" else f"Email failed: {exc}",
            )


class VoiceAlertService:
    """
    Bilingual Amharic & English Voice Engine.
    - Online: Uses neural edge-tts (am-ET-MekdesNeural / am-ET-AmehaNeural / en-US-AriaNeural / en-US-GuyNeural)
    - Offline: Automatically falls back to pyttsx3 (Windows SAPI / espeak)
    - Audio playback on Windows uses built-in MCI (ctypes.windll.winmm) — no extra player needed.
    """

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._stop_flag = False
        self.is_speaking = False
        AUDIO_TEMP_DIR.mkdir(parents=True, exist_ok=True)

    @staticmethod
    def _contains_ethiopic(text: str) -> bool:
        return any("\u1200" <= ch <= "\u137f" for ch in text)

    def speak_async(self, text: str, lang: str = "en", gender: str = "female", rate: float = 1.0) -> None:
        cleaned = text.strip()
        if not cleaned:
            return
        self._stop_flag = False
        self.is_speaking = True
        threading.Thread(
            target=self._speak_worker,
            args=(cleaned, lang, gender, rate),
            daemon=True,
        ).start()

    def stop(self) -> None:
        self._stop_flag = True
        self.is_speaking = False
        if platform.system() == "Windows":
            try:
                ctypes.windll.winmm.mciSendStringW("stop dailytask_voice", None, 0, None)
                ctypes.windll.winmm.mciSendStringW("close dailytask_voice", None, 0, None)
            except Exception:
                pass

    def _speak_worker(self, text: str, lang: str, gender: str, rate: float) -> None:
        try:
            with self._lock:
                if self._stop_flag:
                    return
                use_amharic = self._contains_ethiopic(text) or lang == "am"
                # Try neural online voice only when internet is reachable (skip timeout offline)
                if edge_tts is not None and NetworkMonitor.is_online():
                    ok = self._speak_edge_tts(text, use_amharic, gender, rate)
                    if ok or self._stop_flag:
                        return
                if self._stop_flag:
                    return
                if self._speak_pyttsx3(text, rate):
                    return
                if self._stop_flag:
                    return
                self._play_offline_chime()
        finally:
            self.is_speaking = False

    def _play_offline_chime(self) -> None:
        """Built-in offline alarm chime when neither edge-tts nor pyttsx3 is available."""
        system = platform.system()
        if system == "Windows":
            try:
                import winsound

                for freq, dur in ((880, 180), (1175, 180), (1320, 260)):
                    if self._stop_flag:
                        return
                    winsound.Beep(freq, dur)
                return
            except Exception:
                try:
                    import winsound

                    winsound.MessageBeep(winsound.MB_ICONASTERISK)
                except Exception:
                    pass
                return
        if system == "Darwin":
            try:
                subprocess.run(
                    ["afplay", "/System/Library/Sounds/Glass.aiff"],
                    check=True,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                return
            except Exception:
                pass
        try:
            sys.stdout.write("\a")
            sys.stdout.flush()
        except Exception:
            pass

    def _speak_edge_tts(self, text: str, use_amharic: bool, gender: str, rate: float) -> bool:
        if use_amharic:
            voice = "am-ET-AmehaNeural" if gender == "male" else "am-ET-MekdesNeural"
        else:
            voice = "en-US-GuyNeural" if gender == "male" else "en-US-AriaNeural"
        pct = int(round((max(0.6, min(1.5, float(rate))) - 1.0) * 100))
        rate_str = f"{pct:+d}%"
        mp3_path = AUDIO_TEMP_DIR / f"alert_{int(time.time() * 1000)}.mp3"
        try:
            async def _synth() -> None:
                comm = edge_tts.Communicate(text=text[:600], voice=voice, rate=rate_str)
                await comm.save(str(mp3_path))

            asyncio.run(_synth())
            if self._stop_flag or not mp3_path.exists() or mp3_path.stat().st_size == 0:
                return False
            return self._play_mp3(mp3_path)
        except Exception:
            return False
        finally:
            try:
                if mp3_path.exists():
                    mp3_path.unlink()
            except Exception:
                pass

    def _play_mp3(self, mp3_path: Path) -> bool:
        system = platform.system()
        if system == "Windows":
            try:
                winmm = ctypes.windll.winmm
                alias = "dailytask_voice"
                winmm.mciSendStringW(f"close {alias}", None, 0, None)
                res = winmm.mciSendStringW(f'open "{mp3_path}" type mpegvideo alias {alias}', None, 0, None)
                if res != 0:
                    return False
                winmm.mciSendStringW(f"play {alias} wait", None, 0, None)
                winmm.mciSendStringW(f"close {alias}", None, 0, None)
                return True
            except Exception:
                return False
        if system == "Darwin":
            try:
                subprocess.run(["afplay", str(mp3_path)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                return True
            except Exception:
                return False
        for player in ("mpg123", "ffplay", "cvlc"):
            cmd = [player, "-nodisp", "-autoexit", str(mp3_path)] if player == "ffplay" else [player, str(mp3_path)]
            try:
                subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                return True
            except Exception:
                continue
        return False

    def _speak_pyttsx3(self, text: str, rate: float) -> bool:
        if pyttsx3 is None:
            return False
        try:
            engine = pyttsx3.init()
            base_rate = engine.getProperty("rate") or 175
            engine.setProperty("rate", int(base_rate * max(0.6, min(1.5, float(rate)))))
            engine.say(text)
            engine.runAndWait()
            return True
        except Exception:
            return False


class DesktopNotificationService:
    """Shows native desktop notifications offline/online (plyer, notify-send, osascript, or in-app banner)."""

    @staticmethod
    def notify(title: str, message: str) -> Tuple[bool, str]:
        short_msg = message[:240]
        if plyer_notification is not None:
            try:
                plyer_notification.notify(title=title, message=short_msg, app_name="DailyTask Reminder", timeout=8)
                return True, "Desktop notification shown."
            except Exception:
                pass
        system = platform.system()
        if system == "Linux":
            try:
                subprocess.run(
                    ["notify-send", title, short_msg],
                    check=True,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                return True, "Desktop notification shown (notify-send)."
            except Exception:
                pass
        if system == "Darwin":
            try:
                esc_t = title.replace("\\", "\\\\").replace('"', '\\"')
                esc_m = short_msg.replace("\\", "\\\\").replace('"', '\\"')
                subprocess.run(
                    ["osascript", "-e", f'display notification "{esc_m}" with title "{esc_t}"'],
                    check=True,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                return True, "Desktop notification shown."
            except Exception:
                pass
        return True, "Shown inside app alarm banner (install plyer for OS popup)."


# ==============================================================================
# 6. AUTOMATIC BACKGROUND SCHEDULER (WORKS ONLINE & OFFLINE)
# ==============================================================================

class TaskScheduler:
    """Background daemon checking pending reminders every 10 seconds automatically."""

    def __init__(
        self,
        db: DatabaseManager,
        voice: VoiceAlertService,
        on_live_alert: Callable[[Dict[str, Any]], None],
    ) -> None:
        self.db = db
        self.voice = voice
        self.on_live_alert = on_live_alert
        self._stop_event = threading.Event()
        self._thread: Optional[threading.Thread] = None

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop_event.clear()
        self._thread = threading.Thread(target=self._loop, daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop_event.set()

    def _loop(self) -> None:
        while not self._stop_event.is_set():
            try:
                self.run_tick()
            except Exception as exc:
                print(f"[Scheduler] Warning: {exc}", file=sys.stderr)
            self._stop_event.wait(SCHEDULER_INTERVAL_SECONDS)

    def run_tick(self, now: Optional[datetime.datetime] = None) -> int:
        """Evaluate all pending tasks across users and fire due reminders."""
        now = now or datetime.datetime.now()
        fired_count = 0
        pending = self.db.list_all_pending_for_scheduler()

        for task in pending:
            user_id = int(task["user_id"])
            settings = self.db.get_settings(user_id)
            if is_within_quiet_hours(
                bool(settings["quiet_hours_enabled"]),
                str(settings["quiet_hours_start"]),
                str(settings["quiet_hours_end"]),
                now,
            ):
                continue

            due_dt = parse_due_datetime(task["due_date"], task["due_time"])
            if due_dt is None:
                continue

            snoozed_until = task.get("snoozed_until")
            if snoozed_until:
                try:
                    trigger_dt = datetime.datetime.fromisoformat(snoozed_until)
                except ValueError:
                    trigger_dt = due_dt - datetime.timedelta(minutes=max(0, int(task["reminder_minutes"])))
            else:
                trigger_dt = due_dt - datetime.timedelta(minutes=max(0, int(task["reminder_minutes"])))

            stale_seconds = (now - due_dt).total_seconds()
            if now >= trigger_dt and stale_seconds <= STALE_ALERT_WINDOW_SECONDS:
                self.db.update_task(
                    int(task["id"]),
                    user_id,
                    {"notified_at": now.isoformat(timespec="seconds"), "snoozed_until": None},
                )
                self.dispatch_task_alerts(task, user_id, settings, manual=False)
                fired_count += 1

                # Automatically queue next occurrence for repeated tasks
                if task["recurrence"] != "none":
                    nxt = next_recurrence_date(task["due_date"], task["recurrence"])
                    if nxt and not self.db._task_occurrence_exists(
                        user_id, task["title"], nxt, task["due_time"], int(task["id"])
                    ):
                        self.db.create_task(
                            user_id,
                            {
                                "title": task["title"],
                                "description": task["description"],
                                "category": task["category"],
                                "priority": task["priority"],
                                "due_date": nxt,
                                "due_time": task["due_time"],
                                "reminder_minutes": task["reminder_minutes"],
                                "recurrence": task["recurrence"],
                                "voice_enabled": bool(task["voice_enabled"]),
                                "notify_desktop": bool(task["notify_desktop"]),
                                "notify_telegram": bool(task["notify_telegram"]),
                                "notify_email": bool(task["notify_email"]),
                            },
                        )
        # Automatically flush queued offline Telegram/Email alerts whenever internet returns
        self.flush_outbox(now=now)
        return fired_count

    def flush_outbox(self, now: Optional[datetime.datetime] = None, force_online_check: bool = False) -> int:
        """Send queued offline Telegram & Email notifications automatically once online."""
        now = now or datetime.datetime.now()
        due_items = self.db.list_due_outbox(now.isoformat(timespec="seconds"))
        if not due_items:
            return 0
        if not NetworkMonitor.is_online(force=force_online_check):
            return 0

        delivered = 0
        for item in due_items:
            oid = int(item["id"])
            uid = int(item["user_id"])
            channel = str(item["channel"])
            settings = self.db.get_settings(uid)
            lang = settings.get("language", "en")
            try:
                payload = json.loads(item["payload_json"])
            except Exception:
                self.db.delete_outbox_item(oid)
                continue

            if channel == "telegram":
                ok, detail = TelegramService.send_message(
                    settings.get("telegram_bot_token", ""),
                    settings.get("telegram_chat_id", ""),
                    str(payload.get("tg_html", item["message"])),
                    parse_mode="HTML",
                    lang=lang,
                )
            elif channel == "email":
                ok, detail = EmailService.send_email(
                    host=settings.get("smtp_host", ""),
                    port=int(settings.get("smtp_port", 587)),
                    use_ssl=bool(settings.get("smtp_secure", False)),
                    user=settings.get("smtp_user", ""),
                    password=settings.get("smtp_pass", ""),
                    sender=settings.get("smtp_from", "") or settings.get("smtp_user", ""),
                    recipient=settings.get("email_recipient", "") or settings.get("smtp_user", ""),
                    subject=str(payload.get("subject", "Task Reminder")),
                    body=str(payload.get("body", item["message"])),
                )
            else:
                self.db.delete_outbox_item(oid)
                continue

            if ok:
                self.db.delete_outbox_item(oid)
                self.db.add_log(uid, item["task_id"], item["task_title"], channel, "sent", item["message"], None)
                delivered += 1
            else:
                attempts = int(item["attempts"]) + 1
                max_attempts = int(item["max_attempts"])
                if not NetworkMonitor.is_transient_error(detail) or attempts >= max_attempts:
                    self.db.delete_outbox_item(oid)
                    self.db.add_log(uid, item["task_id"], item["task_title"], channel, "failed", item["message"], detail)
                else:
                    delay_min = min(60, max(1, attempts * 2))
                    next_iso = (now + datetime.timedelta(minutes=delay_min)).isoformat(timespec="seconds")
                    self.db.mark_outbox_retry(oid, attempts, detail, next_iso)
        return delivered

    def dispatch_task_alerts(
        self,
        task: Dict[str, Any],
        user_id: int,
        settings: Optional[Dict[str, Any]] = None,
        manual: bool = False,
    ) -> Dict[str, Tuple[bool, str]]:
        settings = settings or self.db.get_settings(user_id)
        lang = settings.get("language", "en")
        message = format_reminder_text(task["title"], task["due_date"], task["due_time"], lang)
        results: Dict[str, Tuple[bool, str]] = {}

        if task.get("notify_desktop"):
            ok, detail = DesktopNotificationService.notify(tr(lang, "brand_short"), message)
            self.db.add_log(user_id, task["id"], task["title"], "desktop", "sent" if ok else "failed", message, None if ok else detail)
            results["desktop"] = (ok, detail)

        if task.get("voice_enabled") and (settings.get("voice_enabled", True) or manual):
            self.voice.speak_async(message, lang=lang, gender=settings.get("voice_gender", "female"), rate=float(settings.get("voice_rate", 1.0)))
            self.db.add_log(user_id, task["id"], task["title"], "voice", "sent", message)
            results["voice"] = (True, "የድምፅ ማሳሰቢያ ተነብቧል።" if lang == "am" else "Voice alert triggered.")

        # Trigger live in-app alarm banner callback safely (works 100% offline)
        self.on_live_alert(
            {
                "user_id": user_id,
                "task_id": task["id"],
                "title": task["title"],
                "due_time": task["due_time"],
                "message": message,
            }
        )

        online = NetworkMonitor.is_online()
        queued_msg = (
            "ኢንተርኔት የለም — ወደ ተራ ተገብቷል፤ ኢንተርኔት ሲመለስ በራሱ ይላካል።"
            if lang == "am"
            else "Offline — queued and will auto-send when internet returns."
        )

        if task.get("notify_telegram"):
            if not settings.get("telegram_enabled") and not manual:
                off_msg = "ቴሌግራም በቅንብሮች ውስጥ ጠፍቷል።" if lang == "am" else "Telegram is turned off in Settings."
                self.db.add_log(user_id, task["id"], task["title"], "telegram", "skipped", message, off_msg)
                results["telegram"] = (False, off_msg)
            else:
                tg_html = TelegramService.format_task_card(task, message, lang)
                has_tg_creds = bool(settings.get("telegram_bot_token", "").strip() and settings.get("telegram_chat_id", "").strip())
                if not online and has_tg_creds:
                    self.db.enqueue_outbox(user_id, task["id"], task["title"], "telegram", message, {"tg_html": tg_html}, queued_msg)
                    self.db.add_log(user_id, task["id"], task["title"], "telegram", "queued", message, queued_msg)
                    results["telegram"] = (True, queued_msg)
                else:
                    ok, detail = TelegramService.send_message(
                        settings.get("telegram_bot_token", ""),
                        settings.get("telegram_chat_id", ""),
                        tg_html,
                        parse_mode="HTML",
                        lang=lang,
                    )
                    if not ok and has_tg_creds and NetworkMonitor.is_transient_error(detail):
                        self.db.enqueue_outbox(user_id, task["id"], task["title"], "telegram", message, {"tg_html": tg_html}, detail)
                        self.db.add_log(user_id, task["id"], task["title"], "telegram", "queued", message, detail)
                        results["telegram"] = (True, queued_msg)
                    else:
                        self.db.add_log(user_id, task["id"], task["title"], "telegram", "sent" if ok else "failed", message, None if ok else detail)
                        results["telegram"] = (ok, detail)

        if task.get("notify_email"):
            if not settings.get("email_enabled") and not manual:
                off_msg = "ኢሜይል በቅንብሮች ውስጥ ጠፍቷል።" if lang == "am" else "Email is turned off in Settings."
                self.db.add_log(user_id, task["id"], task["title"], "email", "skipped", message, off_msg)
                results["email"] = (False, off_msg)
            else:
                subject = f"ማሳሰቢያ፡ {task['title']}" if lang == "am" else f"Reminder: {task['title']}"
                body = f"{message}\n"
                if task.get("description"):
                    body += f"\n{task['description']}\n"
                body += f"\n— {tr(lang, 'brand')}"
                has_em_creds = bool(settings.get("smtp_user", "").strip() and settings.get("smtp_pass", "").strip())
                if not online and has_em_creds:
                    self.db.enqueue_outbox(user_id, task["id"], task["title"], "email", message, {"subject": subject, "body": body}, queued_msg)
                    self.db.add_log(user_id, task["id"], task["title"], "email", "queued", message, queued_msg)
                    results["email"] = (True, queued_msg)
                else:
                    ok, detail = EmailService.send_email(
                        host=settings.get("smtp_host", ""),
                        port=int(settings.get("smtp_port", 587)),
                        use_ssl=bool(settings.get("smtp_secure", False)),
                        user=settings.get("smtp_user", ""),
                        password=settings.get("smtp_pass", ""),
                        sender=settings.get("smtp_from", "") or settings.get("smtp_user", ""),
                        recipient=settings.get("email_recipient", "") or settings.get("smtp_user", ""),
                        subject=subject,
                        body=body,
                        lang=lang,
                    )
                    if not ok and has_em_creds and NetworkMonitor.is_transient_error(detail):
                        self.db.enqueue_outbox(user_id, task["id"], task["title"], "email", message, {"subject": subject, "body": body}, detail)
                        self.db.add_log(user_id, task["id"], task["title"], "email", "queued", message, detail)
                        results["email"] = (True, queued_msg)
                    else:
                        self.db.add_log(user_id, task["id"], task["title"], "email", "sent" if ok else "failed", message, None if ok else detail)
                        results["email"] = (ok, detail)

        return results


# ==============================================================================
# 7. COLOR PALETTES & AMHARIC FONT SELECTION
# ==============================================================================

THEMES: Dict[str, Dict[str, str]] = {
    "light": {
        "bg": "#f1f5f9",
        "card": "#ffffff",
        "sidebar": "#ffffff",
        "border": "#cbd5e1",
        "text": "#0f172a",
        "muted": "#334155",
        "accent": "#0f766e",
        "accent_hover": "#115e59",
        "accent_soft": "#e6f7f5",
        "accent_text": "#0f5c56",
        "input_bg": "#f8fafc",
        "danger": "#b91c1c",
        "success": "#047857",
        "warning": "#b45309",
        "bar_bg": "#cbd5e1",
    },
    "dark": {
        "bg": "#020617",
        "card": "#0f172a",
        "sidebar": "#0f172a",
        "border": "#334155",
        "text": "#f8fafc",
        "muted": "#cbd5e1",
        "accent": "#0d9488",
        "accent_hover": "#14b8a6",
        "accent_soft": "#134e4a",
        "accent_text": "#5eead4",
        "input_bg": "#020617",
        "danger": "#f87171",
        "success": "#34d399",
        "warning": "#fbbf24",
        "bar_bg": "#334155",
    },
}


def pick_ethiopic_font(root: Any) -> str:
    """Select clearest installed font for both Amharic Unicode and English.
    Ebrima renders noticeably bolder and crisper than Nyala on Windows.
    """
    preferred = ["Noto Sans Ethiopic", "Ebrima", "Abyssinika SIL", "Segoe UI", "Nyala", "Arial"]
    try:
        available = set(tkfont.families(root))
        for name in preferred:
            if name in available:
                return name
    except Exception:
        pass
    return "TkDefaultFont"


# ==============================================================================
# 8. MODERN TKINTER DESKTOP APPLICATION
# ==============================================================================

class DailyTaskApp:
    """Main Tkinter desktop application with Login, Dashboard, Tasks, Calendar, Notepad, Alerts, Settings."""

    def __init__(self) -> None:
        if tk is None:
            raise RuntimeError("tkinter is required to launch the desktop GUI.")

        self.db = DatabaseManager(DB_PATH)
        self.voice = VoiceAlertService()
        self.root = tk.Tk()
        self.root.title(tr("en", "brand"))
        sw = self.root.winfo_screenwidth()
        sh = self.root.winfo_screenheight()
        win_w = min(1220, max(980, sw - 40))
        win_h = min(740, max(600, sh - 84))
        pos_x = max(0, (sw - win_w) // 2)
        pos_y = max(0, (sh - win_h - 32) // 2)
        self.root.geometry(f"{win_w}x{win_h}+{pos_x}+{pos_y}")
        self.root.minsize(960, 580)

        self.font_family = pick_ethiopic_font(self.root)
        self.lang = "en"
        self.theme_name = "light"
        self._apply_ttk_styles()
        self.current_user: Optional[Dict[str, Any]] = None
        self.current_view = "dashboard"
        self.active_alarm: Optional[Dict[str, Any]] = None

        # Calendar & Notepad local UI state
        today = datetime.date.today()
        self.cal_year = today.year
        self.cal_month = today.month
        self.cal_selected = today.strftime("%Y-%m-%d")
        self.selected_note_id: Optional[int] = None
        self.task_filter = "all"

        self.container = tk.Frame(self.root)
        self.container.pack(fill="both", expand=True)

        self.clock_label: Optional[tk.Label] = None
        self.date_label: Optional[tk.Label] = None
        self.greeting_label: Optional[tk.Label] = None

        self._closing = False
        self.scheduler = TaskScheduler(self.db, self.voice, self._on_scheduler_alert)
        self.scheduler.start()

        self.root.protocol("WM_DELETE_WINDOW", self._on_close)
        self._render_auth_screen()
        self._start_live_clock()

    def _apply_ttk_styles(self) -> None:
        """Configure sharp, theme-aware Ethiopic-friendly fonts on ttk tables and comboboxes."""
        try:
            bg = self.c("card")
            fg = self.c("text")
            head_bg = self.c("bg")
            accent = self.c("accent")
            self.root.option_add("*TCombobox*Listbox.font", (self.font_family, 10))
            self.root.option_add("*TCombobox*Listbox.background", bg)
            self.root.option_add("*TCombobox*Listbox.foreground", fg)
            self.root.option_add("*TCombobox*Listbox.selectBackground", accent)
            self.root.option_add("*TCombobox*Listbox.selectForeground", "#ffffff")
            style = ttk.Style(self.root)
            try:
                style.theme_use("clam")
            except Exception:
                pass
            style.configure(
                "TCombobox",
                font=(self.font_family, 10),
                padding=5,
                fieldbackground=self.c("input_bg"),
                background=bg,
                foreground=fg,
            )
            style.configure(
                "Treeview",
                font=(self.font_family, 10),
                rowheight=32,
                background=bg,
                fieldbackground=bg,
                foreground=fg,
                bordercolor=self.c("border"),
            )
            style.map(
                "Treeview",
                background=[("selected", self.c("accent_soft"))],
                foreground=[("selected", self.c("accent_text"))],
            )
            style.configure(
                "Treeview.Heading",
                font=(self.font_family, 10, "bold"),
                background=head_bg,
                foreground=fg,
                relief="flat",
                padding=6,
            )
        except Exception:
            pass

    def c(self, key: str) -> str:
        return THEMES[self.theme_name][key]

    def f(self, size: int = 10, weight: str = "normal") -> Tuple[str, int, str]:
        """Return crisp readable font; bumps small sizes slightly so Amharic stays legible."""
        adjusted = max(10, size + 1) if size <= 10 else size
        return (self.font_family, adjusted, weight)

    def _safe_after(self, delay_ms: int, fn: Callable[[], Any]) -> None:
        if self._closing:
            return
        try:
            self.root.after(delay_ms, fn)
        except Exception:
            pass

    def _on_close(self) -> None:
        self._closing = True
        self.scheduler.stop()
        self.voice.stop()
        self.db.close()
        self.root.destroy()

    def _on_scheduler_alert(self, payload: Dict[str, Any]) -> None:
        def _show() -> None:
            if self._closing or not self.current_user or int(self.current_user["id"]) != int(payload["user_id"]):
                return
            self.active_alarm = payload
            try:
                self.root.deiconify()
                self.root.lift()
            except Exception:
                pass
            self._render_main_shell()

        self._safe_after(0, _show)

    def _start_live_clock(self) -> None:
        def _tick() -> None:
            if self._closing:
                return
            now = datetime.datetime.now()
            if self.clock_label and self.clock_label.winfo_exists():
                self.clock_label.config(text=now.strftime("%I:%M:%S %p") if self.lang == "en" else now.strftime("%H:%M:%S"))
            if self.date_label and self.date_label.winfo_exists():
                self.date_label.config(text=format_localized_date(now, self.lang))
            if self.greeting_label and self.greeting_label.winfo_exists():
                g_key = "morning" if 5 <= now.hour < 12 else ("afternoon" if 12 <= now.hour < 18 else "evening")
                self.greeting_label.config(text=tr(self.lang, g_key))
            self._safe_after(1000, _tick)

        _tick()

    def _clear_container(self) -> None:
        for child in self.container.winfo_children():
            child.destroy()

    def _set_lang(self, lang: str) -> None:
        self.lang = lang
        self.root.title(tr(self.lang, "brand"))
        if self.current_user:
            self.db.update_settings(self.current_user["id"], {"language": lang})
            self._render_main_shell()
        else:
            self._render_auth_screen()

    def _toggle_theme(self) -> None:
        self.theme_name = "dark" if self.theme_name == "light" else "light"
        self._apply_ttk_styles()
        if self.current_user:
            self.db.update_settings(self.current_user["id"], {"theme": self.theme_name})
            self._render_main_shell()
        else:
            self._render_auth_screen()

    def _build_lang_switcher(self, parent: tk.Widget) -> tk.Frame:
        wrap = tk.Frame(parent, bg=self.c("border"), padx=2, pady=2)
        for code, label in (("en", "English"), ("am", "አማርኛ")):
            active = self.lang == code
            btn = tk.Button(
                wrap,
                text=label,
                font=self.f(9, "bold"),
                bg=self.c("card") if active else self.c("bg"),
                fg=self.c("accent_text") if active else self.c("muted"),
                activebackground=self.c("card"),
                relief="flat",
                bd=0,
                padx=10,
                pady=4,
                cursor="hand2",
                command=lambda c=code: self._set_lang(c),
            )
            btn.pack(side="left", padx=1)
        return wrap

    # ------------------------------------------------------------------
    # LOGIN & CREATE ACCOUNT SCREEN
    # ------------------------------------------------------------------

    def _render_auth_screen(self, mode: str = "login") -> None:
        self._clear_container()
        self.container.config(bg=self.c("bg"))

        # Top header bar with clear English | አማርኛ toggle
        header = tk.Frame(self.container, bg=self.c("card"), height=60, highlightthickness=1, highlightbackground=self.c("border"))
        header.pack(fill="x")
        header.pack_propagate(False)

        tk.Label(
            header,
            text=tr(self.lang, "brand"),
            font=self.f(12, "bold"),
            bg=self.c("card"),
            fg=self.c("text"),
        ).pack(side="left", padx=20)

        right = tk.Frame(header, bg=self.c("card"))
        right.pack(side="right", padx=20)
        self._build_lang_switcher(right).pack(side="left", padx=(0, 8))
        tk.Button(
            right,
            text="☀" if self.theme_name == "dark" else "☾",
            font=self.f(11),
            bg=self.c("bg"),
            fg=self.c("text"),
            relief="flat",
            padx=8,
            pady=3,
            cursor="hand2",
            command=self._toggle_theme,
        ).pack(side="left")

        # Centered card
        center = tk.Frame(self.container, bg=self.c("bg"))
        center.pack(fill="both", expand=True)

        card = tk.Frame(center, bg=self.c("card"), padx=32, pady=28, highlightthickness=1, highlightbackground=self.c("border"))
        card.place(relx=0.5, rely=0.5, anchor="center", width=440)

        tk.Label(
            card,
            text=tr(self.lang, "auth_sign_in_title" if mode == "login" else "auth_sign_up_title"),
            font=self.f(16, "bold"),
            bg=self.c("card"),
            fg=self.c("text"),
        ).pack()
        tk.Label(
            card,
            text=tr(self.lang, "auth_sign_in_sub" if mode == "login" else "auth_sign_up_sub"),
            font=self.f(9),
            bg=self.c("card"),
            fg=self.c("muted"),
            wraplength=370,
            justify="center",
        ).pack(pady=(4, 16))

        # Mode switch tabs
        tabs = tk.Frame(card, bg=self.c("bg"), padx=3, pady=3)
        tabs.pack(fill="x", pady=(0, 14))
        for m, key in (("login", "auth_tab_in"), ("register", "auth_tab_up")):
            active = mode == m
            tk.Button(
                tabs,
                text=tr(self.lang, key),
                font=self.f(10, "bold"),
                bg=self.c("card") if active else self.c("bg"),
                fg=self.c("accent_text") if active else self.c("muted"),
                relief="flat",
                pady=6,
                cursor="hand2",
                command=lambda nm=m: self._render_auth_screen(nm),
            ).pack(side="left", fill="x", expand=True)

        err_var = tk.StringVar(value="")
        err_lbl = tk.Label(card, textvariable=err_var, font=self.f(9), bg=self.c("card"), fg=self.c("danger"), wraplength=370)
        err_lbl.pack(fill="x", pady=(0, 6))

        def make_field(label_key: str, show: str = "") -> tk.Entry:
            tk.Label(card, text=tr(self.lang, label_key), font=self.f(9, "bold"), bg=self.c("card"), fg=self.c("text"), anchor="w").pack(fill="x", pady=(6, 2))
            entry = tk.Entry(
                card,
                font=self.f(10),
                show=show,
                bg=self.c("input_bg"),
                fg=self.c("text"),
                insertbackground=self.c("text"),
                relief="flat",
                highlightthickness=1,
                highlightbackground=self.c("border"),
                highlightcolor=self.c("accent"),
            )
            entry.pack(fill="x", ipady=7)
            return entry

        name_entry = make_field("auth_name") if mode == "register" else None
        email_entry = make_field("auth_email")
        pw_entry = make_field("auth_password", show="•")
        confirm_entry = make_field("auth_confirm", show="•") if mode == "register" else None

        def submit(_event: Any = None) -> None:
            em = email_entry.get().strip()
            pw = pw_entry.get()
            if "@" not in em or "." not in em:
                err_var.set(tr(self.lang, "auth_err_email"))
                return
            if mode == "register":
                nm = name_entry.get().strip() if name_entry else ""
                cf = confirm_entry.get() if confirm_entry else ""
                if not nm:
                    err_var.set(tr(self.lang, "auth_err_name"))
                    return
                if len(pw) < 8:
                    err_var.set(tr(self.lang, "auth_err_pw_len"))
                    return
                if pw != cf:
                    err_var.set(tr(self.lang, "auth_err_pw_match"))
                    return
                try:
                    user = self.db.create_user(nm, em, pw, language=self.lang)
                except ValueError:
                    err_var.set(tr(self.lang, "auth_err_exists"))
                    return
            else:
                user = self.db.authenticate_user(em, pw)
                if not user:
                    err_var.set(tr(self.lang, "auth_err_login"))
                    return

            settings = self.db.get_settings(user["id"])
            self.current_user = user
            self.lang = settings.get("language", self.lang)
            self.theme_name = settings.get("theme", self.theme_name)
            self._apply_ttk_styles()
            self.root.title(tr(self.lang, "brand"))
            self.current_view = "dashboard"
            self._render_main_shell()

        pw_entry.bind("<Return>", submit)
        if confirm_entry:
            confirm_entry.bind("<Return>", submit)

        tk.Button(
            card,
            text=tr(self.lang, "auth_tab_in" if mode == "login" else "auth_tab_up"),
            font=self.f(10, "bold"),
            bg=self.c("accent"),
            fg="#ffffff",
            activebackground=self.c("accent_hover"),
            activeforeground="#ffffff",
            relief="flat",
            pady=9,
            cursor="hand2",
            command=submit,
        ).pack(fill="x", pady=(18, 0))

        tk.Frame(card, bg=self.c("border"), height=1).pack(fill="x", pady=(16, 10))
        tk.Button(
            card,
            text=tr(self.lang, "nav_developed_by"),
            font=self.f(9, "bold"),
            bg=self.c("card"),
            fg=self.c("muted"),
            activebackground=self.c("card"),
            activeforeground=self.c("accent_text"),
            relief="flat",
            bd=0,
            cursor="hand2",
            command=self._open_developed_by_modal,
        ).pack(anchor="center")

    # ------------------------------------------------------------------
    # MAIN APPLICATION SHELL (SIDEBAR + HEADER + ACTIVE ALARM BANNER)
    # ------------------------------------------------------------------

    def _render_main_shell(self) -> None:
        assert self.current_user is not None
        self._clear_container()
        self.container.config(bg=self.c("bg"))

        # Sidebar
        sidebar = tk.Frame(self.container, bg=self.c("sidebar"), width=248, highlightthickness=1, highlightbackground=self.c("border"))
        sidebar.pack(side="left", fill="y")
        sidebar.pack_propagate(False)

        brand_box = tk.Frame(sidebar, bg=self.c("sidebar"), padx=16, pady=12)
        brand_box.pack(fill="x", side="top")
        tk.Label(
            brand_box,
            text=tr(self.lang, "brand"),
            font=self.f(11, "bold"),
            bg=self.c("sidebar"),
            fg=self.c("text"),
            wraplength=214,
            justify="left",
            anchor="w",
        ).pack(fill="x")

        tk.Frame(sidebar, bg=self.c("border"), height=1).pack(fill="x", side="top")

        # Pack footer BEFORE nav_frame so user email & Sign Out button are ALWAYS visible
        footer = tk.Frame(sidebar, bg=self.c("sidebar"), padx=12, pady=10)
        footer.pack(fill="x", side="bottom")
        tk.Frame(sidebar, bg=self.c("border"), height=1).pack(fill="x", side="bottom")

        tk.Label(
            footer,
            text=self.current_user["name"],
            font=self.f(10, "bold"),
            bg=self.c("sidebar"),
            fg=self.c("text"),
            anchor="w",
        ).pack(fill="x")
        tk.Label(
            footer,
            text=self.current_user["email"],
            font=self.f(9),
            bg=self.c("sidebar"),
            fg=self.c("muted"),
            anchor="w",
            wraplength=218,
            justify="left",
        ).pack(fill="x", pady=(1, 6))

        controls = tk.Frame(footer, bg=self.c("sidebar"))
        controls.pack(fill="x")
        tk.Button(
            controls,
            text=tr(self.lang, "theme_light" if self.theme_name == "dark" else "theme_dark"),
            font=self.f(9, "bold"),
            bg=self.c("bg"),
            fg=self.c("text"),
            relief="flat",
            highlightthickness=1,
            highlightbackground=self.c("border"),
            padx=8,
            pady=5,
            cursor="hand2",
            command=self._toggle_theme,
        ).pack(side="left", fill="x", expand=True, padx=(0, 4))
        tk.Button(
            controls,
            text=tr(self.lang, "sign_out"),
            font=self.f(9, "bold"),
            bg=self.c("bg"),
            fg=self.c("danger"),
            relief="flat",
            highlightthickness=1,
            highlightbackground=self.c("border"),
            padx=8,
            pady=5,
            cursor="hand2",
            command=self._sign_out,
        ).pack(side="left", fill="x", expand=True)

        nav_frame = tk.Frame(sidebar, bg=self.c("sidebar"), padx=10, pady=6)
        nav_frame.pack(fill="both", expand=True, side="top")

        nav_items = [
            ("dashboard", "nav_dashboard"),
            ("tasks", "nav_tasks"),
            ("calendar", "nav_calendar"),
            ("notepad", "nav_notepad"),
            ("alerts", "nav_alerts"),
            ("settings", "nav_settings"),
        ]
        for view_id, label_key in nav_items:
            active = self.current_view == view_id
            tk.Button(
                nav_frame,
                text=tr(self.lang, label_key),
                font=self.f(11, "bold" if active else "normal"),
                bg=self.c("accent_soft") if active else self.c("sidebar"),
                fg=self.c("accent_text") if active else self.c("text"),
                activebackground=self.c("accent_soft"),
                relief="flat",
                anchor="w",
                padx=14,
                pady=6,
                cursor="hand2",
                command=lambda v=view_id: self._navigate(v),
            ).pack(fill="x", pady=2)

        # Main column (Top bar + Body)
        main_col = tk.Frame(self.container, bg=self.c("bg"))
        main_col.pack(side="left", fill="both", expand=True)

        topbar = tk.Frame(main_col, bg=self.c("card"), height=58, highlightthickness=1, highlightbackground=self.c("border"))
        topbar.pack(fill="x", side="top")
        topbar.pack_propagate(False)

        title_map = {
            "dashboard": tr(self.lang, "brand"),
            "tasks": tr(self.lang, "tasks_title"),
            "calendar": tr(self.lang, "cal_title"),
            "notepad": tr(self.lang, "note_title"),
            "alerts": tr(self.lang, "alerts_title"),
            "settings": tr(self.lang, "settings_title"),
        }
        tk.Label(
            topbar,
            text=title_map.get(self.current_view, tr(self.lang, "brand")),
            font=self.f(13, "bold"),
            bg=self.c("card"),
            fg=self.c("text"),
        ).pack(side="left", padx=20)

        right_bar = tk.Frame(topbar, bg=self.c("card"))
        right_bar.pack(side="right", padx=20)
        self._build_lang_switcher(right_bar).pack(side="left", padx=(0, 10))
        tk.Button(
            right_bar,
            text=tr(self.lang, "new_task"),
            font=self.f(10, "bold"),
            bg=self.c("accent"),
            fg="#ffffff",
            activebackground=self.c("accent_hover"),
            activeforeground="#ffffff",
            relief="flat",
            padx=14,
            pady=5,
            cursor="hand2",
            command=lambda: self._open_task_modal(None),
        ).pack(side="left")

        body = tk.Frame(main_col, bg=self.c("bg"), padx=20, pady=12)
        body.pack(fill="both", expand=True)

        # Active Reminder Alarm Banner
        if self.active_alarm:
            self._render_alarm_banner(body, self.active_alarm)

        if self.current_view == "dashboard":
            self._render_dashboard(body)
        elif self.current_view == "tasks":
            self._render_tasks(body)
        elif self.current_view == "calendar":
            self._render_calendar(body)
        elif self.current_view == "notepad":
            self._render_notepad(body)
        elif self.current_view == "alerts":
            self._render_alerts(body)
        elif self.current_view == "settings":
            self._render_settings(body)

    def _navigate(self, view_id: str) -> None:
        self.current_view = view_id
        self._render_main_shell()

    def _sign_out(self) -> None:
        self.voice.stop()
        self.active_alarm = None
        self.current_user = None
        self.selected_note_id = None
        self._render_auth_screen("login")

    def _render_alarm_banner(self, parent: tk.Frame, alarm: Dict[str, Any]) -> None:
        assert self.current_user is not None
        banner = tk.Frame(parent, bg=self.c("accent_soft"), padx=16, pady=10, highlightthickness=1, highlightbackground=self.c("accent"))
        banner.pack(fill="x", pady=(0, 14))

        left = tk.Frame(banner, bg=self.c("accent_soft"))
        left.pack(side="left", fill="x", expand=True)
        tk.Label(left, text=f"{tr(self.lang, 'alarm_due')} · {alarm['due_time']}", font=self.f(9, "bold"), bg=self.c("accent_soft"), fg=self.c("accent_text"), anchor="w").pack(fill="x")
        tk.Label(left, text=alarm["message"], font=self.f(10), bg=self.c("accent_soft"), fg=self.c("text"), anchor="w").pack(fill="x")

        btns = tk.Frame(banner, bg=self.c("accent_soft"))
        btns.pack(side="right")
        tk.Button(
            btns,
            text=tr(self.lang, "replay_voice"),
            font=self.f(9),
            bg=self.c("card"),
            fg=self.c("text"),
            relief="flat",
            padx=8,
            pady=4,
            command=lambda: self.voice.speak_async(alarm["message"], self.lang),
        ).pack(side="left", padx=3)
        tk.Button(
            btns,
            text=tr(self.lang, "snooze_10"),
            font=self.f(9),
            bg=self.c("card"),
            fg=self.c("text"),
            relief="flat",
            padx=8,
            pady=4,
            command=lambda: self._alarm_snooze(int(alarm["task_id"])),
        ).pack(side="left", padx=3)
        tk.Button(
            btns,
            text=tr(self.lang, "complete"),
            font=self.f(9, "bold"),
            bg=self.c("accent"),
            fg="#ffffff",
            relief="flat",
            padx=10,
            pady=4,
            command=lambda: self._alarm_complete(int(alarm["task_id"])),
        ).pack(side="left", padx=3)
        tk.Button(
            btns,
            text=tr(self.lang, "dismiss"),
            font=self.f(9),
            bg=self.c("accent_soft"),
            fg=self.c("text"),
            relief="flat",
            padx=6,
            pady=4,
            command=self._alarm_dismiss,
        ).pack(side="left", padx=3)

    def _alarm_snooze(self, task_id: int) -> None:
        if self.current_user:
            self.db.snooze_task(task_id, self.current_user["id"], 10)
        self.active_alarm = None
        self._render_main_shell()

    def _alarm_complete(self, task_id: int) -> None:
        if self.current_user:
            self.db.toggle_complete_task(task_id, self.current_user["id"])
        self.active_alarm = None
        self._render_main_shell()

    def _alarm_dismiss(self) -> None:
        self.voice.stop()
        self.active_alarm = None
        self._render_main_shell()

    # ------------------------------------------------------------------
    # DASHBOARD VIEW (CLEAN WHEN EMPTY, LIVE HH:MM:SS CLOCK)
    # ------------------------------------------------------------------

    def _render_dashboard(self, parent: tk.Frame) -> None:
        assert self.current_user is not None
        uid = self.current_user["id"]
        tasks = self.db.list_tasks(uid)
        settings = self.db.get_settings(uid)
        now = datetime.datetime.now()
        today_str = now.strftime("%Y-%m-%d")

        # Top Greeting + Live Real-Time Clock Card
        hero = tk.Frame(parent, bg=self.c("card"), padx=22, pady=18, highlightthickness=1, highlightbackground=self.c("border"))
        hero.pack(fill="x", pady=(0, 14))

        hero_left = tk.Frame(hero, bg=self.c("card"))
        hero_left.pack(side="left", fill="x", expand=True)
        g_key = "morning" if 5 <= now.hour < 12 else ("afternoon" if 12 <= now.hour < 18 else "evening")
        self.greeting_label = tk.Label(hero_left, text=tr(self.lang, g_key), font=self.f(18, "bold"), bg=self.c("card"), fg=self.c("text"), anchor="w")
        self.greeting_label.pack(fill="x")

        if tasks:
            today_tasks = [t for t in tasks if t["due_date"] == today_str]
            today_done = sum(1 for t in today_tasks if t["status"] == "completed")
            pending_upcoming = []
            for t in tasks:
                if t["status"] != "pending":
                    continue
                due_dt = parse_due_datetime(t["due_date"], t["due_time"])
                if due_dt and due_dt >= now - datetime.timedelta(minutes=1):
                    pending_upcoming.append((due_dt, t))
            pending_upcoming.sort(key=lambda x: x[0])
            tk.Label(
                hero_left,
                text=f"{today_done} / {len(today_tasks)} {tr(self.lang, 'done_today')}",
                font=self.f(11),
                bg=self.c("card"),
                fg=self.c("muted"),
                anchor="w",
            ).pack(fill="x", pady=(3, 0))
            if pending_upcoming:
                nxt = pending_upcoming[0][1]
                tk.Label(
                    hero_left,
                    text=f"{tr(self.lang, 'next_reminder')}: {nxt['title']} ({nxt['due_date']} {nxt['due_time']})",
                    font=self.f(10, "bold"),
                    bg=self.c("card"),
                    fg=self.c("accent_text"),
                    anchor="w",
                ).pack(fill="x", pady=(4, 0))

        hero_right = tk.Frame(hero, bg=self.c("card"))
        hero_right.pack(side="right")
        self.clock_label = tk.Label(
            hero_right,
            text=now.strftime("%I:%M:%S %p") if self.lang == "en" else now.strftime("%H:%M:%S"),
            font=(self.font_family, 22, "bold"),
            bg=self.c("card"),
            fg=self.c("text"),
            anchor="e",
        )
        self.clock_label.pack(anchor="e")
        self.date_label = tk.Label(
            hero_right,
            text=format_localized_date(now, self.lang),
            font=self.f(10, "bold"),
            bg=self.c("card"),
            fg=self.c("muted"),
            anchor="e",
        )
        self.date_label.pack(anchor="e")

        # Quick Add Bar (with visible placeholder, Date, Time, Repeat, Voice, Telegram, Email)
        quick = tk.Frame(parent, bg=self.c("card"), padx=18, pady=14, highlightthickness=1, highlightbackground=self.c("border"))
        quick.pack(fill="x", pady=(0, 14))

        row1 = tk.Frame(quick, bg=self.c("card"))
        row1.pack(fill="x")

        placeholder_txt = tr(self.lang, "quick_placeholder")
        q_has_placeholder = [True]
        q_title = tk.Entry(
            row1,
            font=self.f(11),
            bg=self.c("input_bg"),
            fg=self.c("muted"),
            insertbackground=self.c("text"),
            relief="flat",
            highlightthickness=1,
            highlightbackground=self.c("border"),
            highlightcolor=self.c("accent"),
        )
        q_title.insert(0, placeholder_txt)
        q_title.pack(side="left", fill="x", expand=True, ipady=7, padx=(0, 8))

        def _on_q_focus_in(_e: Any) -> None:
            if q_has_placeholder[0]:
                q_title.delete(0, "end")
                q_title.config(fg=self.c("text"))
                q_has_placeholder[0] = False

        def _on_q_focus_out(_e: Any) -> None:
            if not q_title.get().strip():
                q_title.delete(0, "end")
                q_title.insert(0, placeholder_txt)
                q_title.config(fg=self.c("muted"))
                q_has_placeholder[0] = True

        q_title.bind("<FocusIn>", _on_q_focus_in)
        q_title.bind("<FocusOut>", _on_q_focus_out)

        default_time = (now + datetime.timedelta(minutes=30)).strftime("%H:%M")
        q_date = tk.Entry(row1, font=self.f(10), width=12, bg=self.c("input_bg"), fg=self.c("text"), relief="flat", highlightthickness=1, highlightbackground=self.c("border"))
        q_date.insert(0, today_str)
        q_date.pack(side="left", ipady=7, padx=(0, 6))

        q_time = tk.Entry(row1, font=self.f(10), width=7, bg=self.c("input_bg"), fg=self.c("text"), relief="flat", highlightthickness=1, highlightbackground=self.c("border"))
        q_time.insert(0, default_time)
        q_time.pack(side="left", ipady=7, padx=(0, 8))

        row2 = tk.Frame(quick, bg=self.c("card"))
        row2.pack(fill="x", pady=(10, 0))

        rep_map_q = {RECURRENCE_LABELS[self.lang][k]: k for k in RECURRENCES}
        q_repeat = tk.StringVar(value=RECURRENCE_LABELS[self.lang]["daily"])
        repeat_box = ttk.Combobox(row2, textvariable=q_repeat, values=list(rep_map_q.keys()), width=14, font=self.f(10), state="readonly")
        repeat_box.pack(side="left", padx=(0, 14))

        q_voice = tk.BooleanVar(value=True)
        q_tg = tk.BooleanVar(value=bool(settings.get("telegram_enabled") and settings.get("telegram_chat_id")))
        q_email = tk.BooleanVar(value=bool(settings.get("email_enabled") and settings.get("email_recipient")))
        for var, key in ((q_voice, "ch_voice"), (q_tg, "ch_telegram"), (q_email, "ch_email")):
            tk.Checkbutton(
                row2,
                text=tr(self.lang, key),
                variable=var,
                font=self.f(10),
                bg=self.c("card"),
                fg=self.c("text"),
                activebackground=self.c("card"),
                selectcolor=self.c("card"),
            ).pack(side="left", padx=(0, 12))

        def quick_add() -> None:
            title = "" if q_has_placeholder[0] else q_title.get().strip()
            dd = q_date.get().strip()
            dt = q_time.get().strip()
            if not title:
                q_title.focus_set()
                return
            if not parse_due_datetime(dd, dt):
                err_msg = (
                    "እባክዎ YYYY-MM-DD እና HH:MM ይጠቀሙ (ለምሳሌ 09:30)።"
                    if self.lang == "am"
                    else "Use YYYY-MM-DD and HH:MM (e.g. 09:30)."
                )
                messagebox.showerror(tr(self.lang, "brand_short"), err_msg)
                return
            self.db.create_task(
                uid,
                {
                    "title": title,
                    "due_date": dd,
                    "due_time": dt,
                    "reminder_minutes": int(settings.get("default_reminder_minutes", 5)),
                    "recurrence": rep_map_q.get(q_repeat.get(), "daily"),
                    "voice_enabled": q_voice.get(),
                    "notify_desktop": True,
                    "notify_telegram": q_tg.get(),
                    "notify_email": q_email.get(),
                },
            )
            self._render_main_shell()

        q_title.bind("<Return>", lambda _e: quick_add())
        tk.Button(
            row1,
            text=f"+ {tr(self.lang, 'add_task')}",
            font=self.f(10, "bold"),
            bg=self.c("accent"),
            fg="#ffffff",
            relief="flat",
            padx=16,
            pady=7,
            cursor="hand2",
            command=quick_add,
        ).pack(side="left")

        # Clean empty state if user has not entered any tasks yet
        if not tasks:
            empty = tk.Frame(parent, bg=self.c("card"), padx=32, pady=48, highlightthickness=1, highlightbackground=self.c("border"))
            empty.pack(fill="both", expand=True)
            tk.Label(empty, text=tr(self.lang, "empty_title"), font=self.f(16, "bold"), bg=self.c("card"), fg=self.c("text")).pack()
            tk.Label(empty, text=tr(self.lang, "empty_desc"), font=self.f(11), bg=self.c("card"), fg=self.c("muted"), wraplength=540, justify="center").pack(pady=(10, 22))
            tk.Button(
                empty,
                text=f"+ {tr(self.lang, 'create_first')}",
                font=self.f(11, "bold"),
                bg=self.c("accent"),
                fg="#ffffff",
                relief="flat",
                padx=22,
                pady=10,
                cursor="hand2",
                command=lambda: self._open_task_modal(None),
            ).pack()
            return

        # KPI Strip (shown ONLY when user has real tasks)
        completed_count = sum(1 for t in tasks if t["status"] == "completed")
        pending_tasks = [t for t in tasks if t["status"] == "pending"]
        today_tasks = [t for t in tasks if t["due_date"] == today_str]
        overdue_count = sum(1 for t in pending_tasks if (parse_due_datetime(t["due_date"], t["due_time"]) or now) < now)
        due_24h = sum(
            1
            for t in pending_tasks
            if (parse_due_datetime(t["due_date"], t["due_time"]) or now) >= now
            and (parse_due_datetime(t["due_date"], t["due_time"]) or now) <= now + datetime.timedelta(hours=24)
        )

        kpi_strip = tk.Frame(parent, bg=self.c("card"), highlightthickness=1, highlightbackground=self.c("border"))
        kpi_strip.pack(fill="x", pady=(0, 14))
        for idx, (label_key, val, col_key) in enumerate(
            [
                ("kpi_today", len(today_tasks), "text"),
                ("kpi_completed", completed_count, "success"),
                ("kpi_due_soon", due_24h, "warning"),
                ("kpi_overdue", overdue_count, "danger" if overdue_count else "text"),
            ]
        ):
            cell = tk.Frame(kpi_strip, bg=self.c("card"), padx=18, pady=12)
            cell.grid(row=0, column=idx, sticky="nsew")
            kpi_strip.columnconfigure(idx, weight=1)
            tk.Label(cell, text=tr(self.lang, label_key), font=self.f(10), bg=self.c("card"), fg=self.c("muted"), anchor="w").pack(fill="x")
            tk.Label(cell, text=str(val), font=(self.font_family, 21, "bold"), bg=self.c("card"), fg=self.c(col_key), anchor="w").pack(fill="x")

        # Bottom 2-column grid: Today's Schedule + Weekly Chart
        cols = tk.Frame(parent, bg=self.c("bg"))
        cols.pack(fill="both", expand=True)
        cols.columnconfigure(0, weight=3)
        cols.columnconfigure(1, weight=2)
        cols.rowconfigure(0, weight=1)

        sched = tk.Frame(cols, bg=self.c("card"), padx=18, pady=14, highlightthickness=1, highlightbackground=self.c("border"))
        sched.grid(row=0, column=0, sticky="nsew", padx=(0, 10))
        tk.Label(sched, text=tr(self.lang, "today_schedule"), font=self.f(12, "bold"), bg=self.c("card"), fg=self.c("text"), anchor="w").pack(fill="x", pady=(0, 8))

        if not today_tasks:
            tk.Label(sched, text=tr(self.lang, "no_today"), font=self.f(10), bg=self.c("card"), fg=self.c("muted"), pady=24).pack()
        else:
            for task in sorted(today_tasks, key=lambda x: x["due_time"])[:10]:
                row = tk.Frame(sched, bg=self.c("card"), pady=5)
                row.pack(fill="x")
                done = task["status"] == "completed"
                tk.Button(
                    row,
                    text="✓" if done else "○",
                    font=self.f(12, "bold"),
                    bg=self.c("card"),
                    fg=self.c("success") if done else self.c("muted"),
                    relief="flat",
                    cursor="hand2",
                    command=lambda tid=task["id"]: self._toggle_complete(tid),
                ).pack(side="left", padx=(0, 6))
                rep = RECURRENCE_LABELS[self.lang].get(task["recurrence"], task["recurrence"])
                info = f"{task['due_time']}  ·  {task['title']}  ({rep})"
                tk.Label(row, text=info, font=self.f(10), bg=self.c("card"), fg=self.c("muted") if done else self.c("text"), anchor="w").pack(side="left", fill="x", expand=True)
                tk.Button(
                    row,
                    text=tr(self.lang, "edit"),
                    font=self.f(9),
                    bg=self.c("bg"),
                    fg=self.c("text"),
                    relief="flat",
                    padx=7,
                    pady=2,
                    cursor="hand2",
                    command=lambda tk_item=task: self._open_task_modal(tk_item),
                ).pack(side="right", padx=(4, 0))
                tk.Button(
                    row,
                    text=tr(self.lang, "speak"),
                    font=self.f(9),
                    bg=self.c("bg"),
                    fg=self.c("accent_text"),
                    relief="flat",
                    padx=7,
                    pady=2,
                    cursor="hand2",
                    command=lambda tk_item=task: self.voice.speak_async(
                        format_reminder_text(tk_item["title"], tk_item["due_date"], tk_item["due_time"], self.lang),
                        self.lang,
                    ),
                ).pack(side="right")

        # Weekly Activity Canvas Chart (resizes cleanly & displays bar counts)
        chart_card = tk.Frame(cols, bg=self.c("card"), padx=18, pady=14, highlightthickness=1, highlightbackground=self.c("border"))
        chart_card.grid(row=0, column=1, sticky="nsew")
        tk.Label(chart_card, text=tr(self.lang, "weekly_activity"), font=self.f(12, "bold"), bg=self.c("card"), fg=self.c("text"), anchor="w").pack(fill="x", pady=(0, 8))

        canvas = tk.Canvas(chart_card, height=180, bg=self.c("card"), highlightthickness=0)
        canvas.pack(fill="both", expand=True)
        monday = now.date() - datetime.timedelta(days=now.weekday())
        labels = WEEKDAYS_SHORT.get(self.lang, WEEKDAYS_SHORT["en"])
        counts = []
        for i in range(7):
            dstr = (monday + datetime.timedelta(days=i)).strftime("%Y-%m-%d")
            day_list = [t for t in tasks if t["due_date"] == dstr]
            counts.append((labels[i], len(day_list), sum(1 for t in day_list if t["status"] == "completed")))
        max_c = max([c[1] for c in counts] + [1])

        def _draw_chart(_e: Any = None) -> None:
            if not canvas.winfo_exists():
                return
            canvas.delete("all")
            w = max(280, canvas.winfo_width())
            slot = w / 7.0
            bar_w = max(18, min(32, int(slot * 0.56)))
            base_y = 140
            max_h = 104
            for i, (lbl, total, done_c) in enumerate(counts):
                cx = slot * (i + 0.5)
                x0 = cx - bar_w / 2
                bar_h = int((total / max_c) * max_h) if total else 6
                canvas.create_rectangle(x0, base_y - bar_h, x0 + bar_w, base_y, fill=self.c("bar_bg"), outline="")
                if total and done_c:
                    done_h = int((done_c / total) * bar_h)
                    canvas.create_rectangle(x0, base_y - done_h, x0 + bar_w, base_y, fill=self.c("accent"), outline="")
                if total:
                    canvas.create_text(cx, base_y - bar_h - 10, text=str(total), fill=self.c("text"), font=self.f(9, "bold"))
                canvas.create_text(cx, base_y + 18, text=lbl, fill=self.c("text"), font=self.f(9, "bold"))

        canvas.bind("<Configure>", _draw_chart)
        self._safe_after(20, _draw_chart)

    def _toggle_complete(self, task_id: int) -> None:
        if self.current_user:
            self.db.toggle_complete_task(task_id, self.current_user["id"])
        self._render_main_shell()

    # ------------------------------------------------------------------
    # TASKS VIEW
    # ------------------------------------------------------------------

    def _render_tasks(self, parent: tk.Frame) -> None:
        assert self.current_user is not None
        uid = self.current_user["id"]
        all_tasks = self.db.list_tasks(uid)
        now = datetime.datetime.now()
        today_str = now.strftime("%Y-%m-%d")

        bar = tk.Frame(parent, bg=self.c("bg"))
        bar.pack(fill="x", pady=(0, 10))
        for fid, lkey in (
            ("all", "filter_all"),
            ("today", "filter_today"),
            ("pending", "filter_pending"),
            ("completed", "filter_completed"),
            ("overdue", "filter_overdue"),
        ):
            active = self.task_filter == fid
            tk.Button(
                bar,
                text=tr(self.lang, lkey),
                font=self.f(9, "bold" if active else "normal"),
                bg=self.c("accent") if active else self.c("card"),
                fg="#ffffff" if active else self.c("text"),
                relief="flat",
                padx=12,
                pady=5,
                cursor="hand2",
                command=lambda f=fid: self._set_task_filter(f),
            ).pack(side="left", padx=(0, 5))

        search_ph = f"{tr(self.lang, 'search')}..."
        search_has_ph = [True]
        search_var = tk.StringVar(value=search_ph)
        search_entry = tk.Entry(
            bar,
            textvariable=search_var,
            font=self.f(10),
            width=24,
            bg=self.c("card"),
            fg=self.c("muted"),
            insertbackground=self.c("text"),
            relief="flat",
            highlightthickness=1,
            highlightbackground=self.c("border"),
            highlightcolor=self.c("accent"),
        )
        search_entry.pack(side="right", ipady=5)

        def _s_in(_e: Any) -> None:
            if search_has_ph[0]:
                search_has_ph[0] = False
                search_var.set("")
                search_entry.config(fg=self.c("text"))

        def _s_out(_e: Any) -> None:
            if not search_var.get().strip():
                search_has_ph[0] = True
                search_entry.config(fg=self.c("muted"))
                search_var.set(search_ph)

        search_entry.bind("<FocusIn>", _s_in)
        search_entry.bind("<FocusOut>", _s_out)

        def filter_list() -> List[Dict[str, Any]]:
            q = "" if search_has_ph[0] else search_var.get().strip().lower()
            out = []
            for t in all_tasks:
                if q and q not in t["title"].lower() and q not in t["description"].lower():
                    continue
                due_dt = parse_due_datetime(t["due_date"], t["due_time"])
                is_over = t["status"] == "pending" and due_dt is not None and due_dt < now
                if self.task_filter == "today" and t["due_date"] != today_str:
                    continue
                if self.task_filter == "pending" and t["status"] != "pending":
                    continue
                if self.task_filter == "completed" and t["status"] != "completed":
                    continue
                if self.task_filter == "overdue" and not is_over:
                    continue
                out.append(t)
            return out

        # Pack bottom actions bar FIRST so buttons are ALWAYS visible regardless of window height
        actions = tk.Frame(parent, bg=self.c("bg"), pady=8)
        actions.pack(side="bottom", fill="x")

        tree_wrap = tk.Frame(parent, bg=self.c("card"), highlightthickness=1, highlightbackground=self.c("border"))
        tree_wrap.pack(side="top", fill="both", expand=True)
        cols = ("title", "schedule", "category", "priority", "repeat", "status", "channels")
        tree = ttk.Treeview(tree_wrap, columns=cols, show="headings", height=6)
        tree_sb = ttk.Scrollbar(tree_wrap, orient="vertical", command=tree.yview)
        tree_hsb = ttk.Scrollbar(tree_wrap, orient="horizontal", command=tree.xview)
        tree.configure(yscrollcommand=tree_sb.set, xscrollcommand=tree_hsb.set)
        tree.tag_configure("overdue", foreground="#dc2626" if self.theme_name == "light" else "#f87171")
        tree.tag_configure("completed", foreground=self.c("muted"))
        for c_id, l_key, w, mw in (
            ("title", "col_title", 230, 140),
            ("schedule", "col_schedule", 135, 110),
            ("category", "col_category", 90, 70),
            ("priority", "col_priority", 80, 65),
            ("repeat", "col_repeat", 95, 75),
            ("status", "col_status", 95, 75),
            ("channels", "col_channels", 120, 90),
        ):
            tree.heading(c_id, text=tr(self.lang, l_key))
            tree.column(c_id, width=w, minwidth=mw, anchor="w", stretch=(c_id == "title"))
        tree_hsb.pack(side="bottom", fill="x")
        tree_sb.pack(side="right", fill="y")
        tree.pack(side="left", fill="both", expand=True)

        empty_msg_txt = (
            "ምንም ተግባር የለም — ከላይ «+ አዲስ ተግባር» የሚለውን ይጫኑ።"
            if self.lang == "am"
            else "No tasks found — click '+ New Task' to add one."
        )
        empty_lbl = tk.Label(
            tree_wrap,
            text=empty_msg_txt,
            font=self.f(11),
            bg=self.c("card"),
            fg=self.c("muted"),
            padx=20,
            pady=12,
        )

        count_lbl = tk.Label(
            parent,
            text="",
            font=self.f(9),
            bg=self.c("bg"),
            fg=self.c("muted"),
        )

        def populate(*_args: Any) -> None:
            for item in tree.get_children():
                tree.delete(item)
            rows = filter_list()
            if not rows:
                empty_lbl.place(relx=0.5, rely=0.5, anchor="center")
            else:
                empty_lbl.place_forget()
            for t in rows:
                ch_short = CHANNEL_SHORT.get(self.lang, CHANNEL_SHORT["en"])
                chans = []
                if t["voice_enabled"]:
                    chans.append(ch_short["voice"])
                if t["notify_desktop"]:
                    chans.append(ch_short["desktop"])
                if t["notify_telegram"]:
                    chans.append(ch_short["telegram"])
                if t["notify_email"]:
                    chans.append(ch_short["email"])
                due_dt = parse_due_datetime(t["due_date"], t["due_time"])
                is_over = t["status"] == "pending" and due_dt is not None and due_dt < now
                status_key = (
                    "status_completed"
                    if t["status"] == "completed"
                    else ("status_overdue" if is_over else "status_pending")
                )
                row_tag = "completed" if t["status"] == "completed" else ("overdue" if is_over else "normal")
                tree.insert(
                    "",
                    "end",
                    iid=str(t["id"]),
                    tags=(row_tag,),
                    values=(
                        t["title"],
                        f"{t['due_date']} {t['due_time']}",
                        CATEGORY_LABELS[self.lang].get(t["category"], t["category"]),
                        PRIORITY_LABELS[self.lang].get(t["priority"], t["priority"]),
                        RECURRENCE_LABELS[self.lang].get(t["recurrence"], t["recurrence"]),
                        tr(self.lang, status_key),
                        " · ".join(chans),
                    ),
                )
            try:
                if count_lbl.winfo_exists():
                    count_lbl.config(
                        text=(f"ጠቅላላ፦ {len(rows)} ተግባራት" if self.lang == "am" else f"{len(rows)} task(s)")
                    )
            except tk.TclError:
                pass

        search_var.trace_add("write", populate)
        populate()

        def selected_id() -> Optional[int]:
            sel = tree.selection()
            return int(sel[0]) if sel else None

        tree.bind("<Double-1>", lambda _e: self._act_selected(selected_id(), lambda tid: self._open_task_modal(self.db.get_task(tid, uid)), refresh=False))

        def make_btn(label_txt: str, cmd: Callable[[], None], color: Optional[str] = None) -> tk.Button:
            b = tk.Button(
                actions,
                text=label_txt,
                font=self.f(9, "bold" if color else "normal"),
                bg=color or self.c("card"),
                fg="#ffffff" if color else self.c("text"),
                activebackground=color or self.c("bg"),
                activeforeground="#ffffff" if color else self.c("text"),
                relief="flat",
                highlightthickness=0 if color else 1,
                highlightbackground=self.c("border"),
                padx=11,
                pady=6,
                cursor="hand2",
                command=cmd,
            )
            b.pack(side="left", padx=(0, 6))
            return b

        def _complete_selected(tid: int) -> bool:
            updated, spawned = self.db.toggle_complete_task(tid, uid)
            if updated and spawned:
                msg = (
                    f"ተግባሩ ተጠናቋል! ቀጣዩ ተደጋጋሚ ተግባር በ {spawned['due_date']} {spawned['due_time']} በራሱ ተፈጥሯል።"
                    if self.lang == "am"
                    else f"Task completed! Next recurring task auto-created for {spawned['due_date']} {spawned['due_time']}."
                )
                messagebox.showinfo(tr(self.lang, "brand_short"), msg)
            return updated is not None

        def _snooze_selected(tid: int) -> bool:
            updated = self.db.snooze_task(tid, uid, 15)
            if updated:
                until_raw = str(updated.get("snoozed_until") or "").replace("T", " ")[11:16]
                msg = (
                    f"ተግባሩ ለ15 ደቂቃ ተዘግይቷል።" + (f" (ቀጣይ ማሳሰቢያ፦ {until_raw})" if until_raw else "")
                    if self.lang == "am"
                    else f"Task snoozed for 15 minutes." + (f" (Next alert: {until_raw})" if until_raw else "")
                )
                messagebox.showinfo(tr(self.lang, "brand_short"), msg)
            return updated is not None

        def _sync_speak_btn() -> None:
            try:
                if not speak_btn.winfo_exists():
                    return
                if self.voice.is_speaking:
                    speak_btn.config(
                        text=("■ ድምፅ አቁም" if self.lang == "am" else "■ Stop"),
                        bg=self.c("accent_soft"),
                        fg=self.c("accent_text"),
                    )
                    self.root.after(250, _sync_speak_btn)
                else:
                    speak_btn.config(
                        text=f"▶ {tr(self.lang, 'speak')}",
                        bg=self.c("card"),
                        fg=self.c("text"),
                    )
            except tk.TclError:
                return

        def _on_speak_click() -> None:
            if self.voice.is_speaking:
                self.voice.stop()
                _sync_speak_btn()
                return
            self._act_selected(selected_id(), self._speak_task_by_id, refresh=False)
            _sync_speak_btn()

        complete_btn = make_btn(
            f"✓ {tr(self.lang, 'complete')}",
            lambda: self._act_selected(selected_id(), _complete_selected),
            self.c("accent"),
        )
        make_btn(
            f"✎ {tr(self.lang, 'edit')}",
            lambda: self._act_selected(selected_id(), lambda tid: self._open_task_modal(self.db.get_task(tid, uid)), refresh=False),
        )
        make_btn(
            f"↻ {tr(self.lang, 'snooze_15')}",
            lambda: self._act_selected(selected_id(), _snooze_selected),
        )
        speak_btn = make_btn(
            f"■ {'ድምፅ አቁም' if self.lang == 'am' else 'Stop'}" if self.voice.is_speaking else f"▶ {tr(self.lang, 'speak')}",
            _on_speak_click,
        )
        if self.voice.is_speaking:
            self.root.after(250, _sync_speak_btn)
        make_btn(
            f"→ {tr(self.lang, 'send_now')}",
            lambda: self._act_selected(selected_id(), self._send_task_alert_now, refresh=False),
        )
        make_btn(
            f"✕ {tr(self.lang, 'delete')}",
            lambda: self._act_selected(selected_id(), self._delete_task_confirm),
            self.c("danger"),
        )
        count_lbl.pack(in_=actions, side="right", padx=(8, 0))

        def _on_row_select(_e: Any) -> None:
            tid = selected_id()
            if tid is None:
                return
            row_obj = self.db.get_task(tid, uid)
            if not row_obj:
                return
            if row_obj["status"] == "completed":
                complete_btn.config(text=("↺ መልስ" if self.lang == "am" else "↺ Reopen"))
            else:
                complete_btn.config(text=f"✓ {tr(self.lang, 'complete')}")

        tree.bind("<<TreeviewSelect>>", _on_row_select)

    def _set_task_filter(self, fid: str) -> None:
        self.task_filter = fid
        self._render_main_shell()

    def _act_selected(self, tid: Optional[int], fn: Callable[[int], Any], refresh: bool = True) -> None:
        if tid is None:
            msg = (
                "እባክዎ መጀመሪያ ከሰንጠረዡ አንድ ተግባር ይምረጡ።"
                if self.lang == "am"
                else "Please select a task from the table first."
            )
            messagebox.showinfo(tr(self.lang, "brand_short"), msg)
            return
        res = fn(tid)
        if refresh and res is not False:
            self._render_main_shell()

    def _speak_task_by_id(self, task_id: int) -> None:
        if not self.current_user:
            return
        uid = self.current_user["id"]
        t = self.db.get_task(task_id, uid)
        if t:
            settings = self.db.get_settings(uid)
            self.voice.speak_async(
                format_reminder_text(t["title"], t["due_date"], t["due_time"], self.lang),
                self.lang,
                gender=settings.get("voice_gender", "female"),
                rate=float(settings.get("voice_rate", 1.0)),
            )

    def _send_task_alert_now(self, task_id: int) -> None:
        if not self.current_user:
            return
        uid = self.current_user["id"]
        t = self.db.get_task(task_id, uid)
        if not t:
            return

        def _worker() -> None:
            cur_lang = self.lang
            res = self.scheduler.dispatch_task_alerts(t, uid, manual=True)
            ch_lbl = CHANNEL_LABELS.get(cur_lang, CHANNEL_LABELS["en"])
            ok_lbl = "ተሳክቷል" if cur_lang == "am" else "OK"
            fail_lbl = "አልተሳካም" if cur_lang == "am" else "Failed"
            none_lbl = (
                "ለዚህ ተግባር ምንም የማሳወቂያ መንገድ አልተመረጠም።"
                if cur_lang == "am"
                else "No notification channels are enabled on this task."
            )
            lines = [f"{ch_lbl.get(k, k)}: {ok_lbl if ok else fail_lbl} — {msg}" for k, (ok, msg) in res.items()]
            self._safe_after(0, lambda: messagebox.showinfo(tr(cur_lang, "brand_short"), "\n".join(lines) or none_lbl))

        threading.Thread(target=_worker, daemon=True).start()

    def _delete_task_confirm(self, task_id: int) -> bool:
        if not self.current_user:
            return False
        prompt = (
            "ይህን ተግባር በእርግጥ መሰረዝ ይፈልጋሉ?"
            if self.lang == "am"
            else "Are you sure you want to delete this task?"
        )
        if messagebox.askyesno(tr(self.lang, "brand_short"), prompt):
            self.voice.stop()
            self.db.delete_task(task_id, self.current_user["id"])
            return True
        return False

    # ------------------------------------------------------------------
    # TASK CREATE / EDIT MODAL (WITH HOUR/MINUTE PICKERS & RECURRENCE)
    # ------------------------------------------------------------------

    def _open_task_modal(self, existing: Optional[Dict[str, Any]], preset_date: Optional[str] = None) -> None:
        assert self.current_user is not None
        uid = self.current_user["id"]
        settings = self.db.get_settings(uid)

        win = tk.Toplevel(self.root)
        win.title(tr(self.lang, "modal_edit" if existing else "modal_create"))
        win.geometry("480x560")
        win.config(bg=self.c("card"))
        win.transient(self.root)
        win.grab_set()

        pad = tk.Frame(win, bg=self.c("card"), padx=22, pady=18)
        pad.pack(fill="both", expand=True)

        tk.Label(pad, text=tr(self.lang, "field_title"), font=self.f(9, "bold"), bg=self.c("card"), fg=self.c("text"), anchor="w").pack(fill="x")
        title_e = tk.Entry(pad, font=self.f(10), bg=self.c("input_bg"), fg=self.c("text"), relief="flat", highlightthickness=1, highlightbackground=self.c("border"))
        title_e.pack(fill="x", ipady=5, pady=(2, 8))
        if existing:
            title_e.insert(0, existing["title"])

        tk.Label(pad, text=tr(self.lang, "field_desc"), font=self.f(9, "bold"), bg=self.c("card"), fg=self.c("text"), anchor="w").pack(fill="x")
        desc_e = tk.Text(pad, height=3, font=self.f(9), bg=self.c("input_bg"), fg=self.c("text"), relief="flat", highlightthickness=1, highlightbackground=self.c("border"))
        desc_e.pack(fill="x", pady=(2, 8))
        if existing:
            desc_e.insert("1.0", existing["description"])

        row_cp = tk.Frame(pad, bg=self.c("card"))
        row_cp.pack(fill="x", pady=(0, 8))
        cat_map = {CATEGORY_LABELS[self.lang][k]: k for k in CATEGORIES}
        pri_map = {PRIORITY_LABELS[self.lang][k]: k for k in PRIORITIES}
        init_cat = existing["category"] if existing else "Work"
        init_pri = existing["priority"] if existing else "medium"
        cat_var = tk.StringVar(value=CATEGORY_LABELS[self.lang].get(init_cat, init_cat))
        pri_var = tk.StringVar(value=PRIORITY_LABELS[self.lang].get(init_pri, init_pri))
        tk.Label(row_cp, text=tr(self.lang, "field_category"), font=self.f(9, "bold"), bg=self.c("card"), fg=self.c("text")).pack(side="left")
        ttk.Combobox(row_cp, textvariable=cat_var, values=list(cat_map.keys()), width=12, state="readonly").pack(side="left", padx=(6, 16))
        tk.Label(row_cp, text=tr(self.lang, "field_priority"), font=self.f(9, "bold"), bg=self.c("card"), fg=self.c("text")).pack(side="left")
        ttk.Combobox(row_cp, textvariable=pri_var, values=list(pri_map.keys()), width=11, state="readonly").pack(side="left", padx=6)

        now = datetime.datetime.now() + datetime.timedelta(minutes=30)
        init_date = existing["due_date"] if existing else (preset_date or now.strftime("%Y-%m-%d"))
        init_hh, init_mm = (existing["due_time"].split(":") if existing else (now.strftime("%H"), now.strftime("%M")))

        row_dt = tk.Frame(pad, bg=self.c("card"))
        row_dt.pack(fill="x", pady=(0, 8))
        tk.Label(row_dt, text=tr(self.lang, "field_date"), font=self.f(9, "bold"), bg=self.c("card"), fg=self.c("text")).pack(side="left")
        date_e = tk.Entry(row_dt, font=self.f(9), width=12, bg=self.c("input_bg"), fg=self.c("text"), relief="flat", highlightthickness=1, highlightbackground=self.c("border"))
        date_e.insert(0, init_date)
        date_e.pack(side="left", padx=(6, 12), ipady=3)

        tk.Label(row_dt, text="HH:MM", font=self.f(9, "bold"), bg=self.c("card"), fg=self.c("text")).pack(side="left")
        hh_var = tk.StringVar(value=init_hh)
        mm_var = tk.StringVar(value=init_mm)
        ttk.Combobox(row_dt, textvariable=hh_var, values=[f"{h:02d}" for h in range(24)], width=4, state="readonly").pack(side="left", padx=2)
        tk.Label(row_dt, text=":", bg=self.c("card"), fg=self.c("text")).pack(side="left")
        ttk.Combobox(row_dt, textvariable=mm_var, values=[f"{m:02d}" for m in range(60)], width=4, state="readonly").pack(side="left", padx=2)

        row_rl = tk.Frame(pad, bg=self.c("card"))
        row_rl.pack(fill="x", pady=(0, 8))
        tk.Label(row_rl, text=tr(self.lang, "field_repeat"), font=self.f(9, "bold"), bg=self.c("card"), fg=self.c("text")).pack(side="left")
        rep_map = {RECURRENCE_LABELS[self.lang][k]: k for k in RECURRENCES}
        init_rep = existing["recurrence"] if existing else "daily"
        rep_var = tk.StringVar(value=RECURRENCE_LABELS[self.lang].get(init_rep, init_rep))
        ttk.Combobox(row_rl, textvariable=rep_var, values=list(rep_map.keys()), width=13, state="readonly").pack(side="left", padx=(6, 16))

        tk.Label(row_rl, text=tr(self.lang, "field_lead"), font=self.f(9, "bold"), bg=self.c("card"), fg=self.c("text")).pack(side="left")
        lead_e = tk.Entry(row_rl, font=self.f(9), width=6, bg=self.c("input_bg"), fg=self.c("text"), relief="flat", highlightthickness=1, highlightbackground=self.c("border"))
        lead_e.insert(0, str(existing["reminder_minutes"] if existing else settings.get("default_reminder_minutes", 5)))
        lead_e.pack(side="left", padx=6, ipady=3)

        tk.Label(pad, text=tr(self.lang, "field_channels"), font=self.f(9, "bold"), bg=self.c("card"), fg=self.c("text"), anchor="w").pack(fill="x", pady=(6, 2))
        v_desk = tk.BooleanVar(value=bool(existing["notify_desktop"]) if existing else True)
        v_voice = tk.BooleanVar(value=bool(existing["voice_enabled"]) if existing else True)
        v_tg = tk.BooleanVar(value=bool(existing["notify_telegram"]) if existing else bool(settings.get("telegram_enabled") and settings.get("telegram_chat_id")))
        v_em = tk.BooleanVar(value=bool(existing["notify_email"]) if existing else bool(settings.get("email_enabled") and settings.get("email_recipient")))
        for var, key in ((v_desk, "ch_desktop"), (v_voice, "ch_voice"), (v_tg, "ch_telegram"), (v_em, "ch_email")):
            tk.Checkbutton(pad, text=tr(self.lang, key), variable=var, font=self.f(9), bg=self.c("card"), fg=self.c("text"), selectcolor=self.c("card"), anchor="w").pack(fill="x")

        btns = tk.Frame(pad, bg=self.c("card"), pady=14)
        btns.pack(fill="x")

        def preview() -> None:
            t_txt = title_e.get().strip() or ("ኳስ" if self.lang == "am" else "Sample Task")
            self.voice.speak_async(
                format_reminder_text(t_txt, date_e.get().strip(), f"{hh_var.get()}:{mm_var.get()}", self.lang),
                self.lang,
                gender=settings.get("voice_gender", "female"),
                rate=float(settings.get("voice_rate", 1.0)),
            )

        def save_task() -> None:
            t_txt = title_e.get().strip()
            dd = date_e.get().strip()
            dt = f"{hh_var.get()}:{mm_var.get()}"
            if not t_txt:
                err_t = "እባክዎ የተግባሩን ርዕስ ያስገቡ።" if self.lang == "am" else "Please enter a task title."
                messagebox.showerror(tr(self.lang, "brand_short"), err_t, parent=win)
                return
            if not parse_due_datetime(dd, dt):
                err_d = "ቀኑ YYYY-MM-DD መሆን አለበት።" if self.lang == "am" else "Date must be YYYY-MM-DD."
                messagebox.showerror(tr(self.lang, "brand_short"), err_d, parent=win)
                return
            try:
                lead = max(0, min(1440, int(lead_e.get().strip() or "0")))
            except ValueError:
                lead = 5
            payload = {
                "title": t_txt,
                "description": desc_e.get("1.0", "end-1c").strip(),
                "category": cat_map.get(cat_var.get(), "Work"),
                "priority": pri_map.get(pri_var.get(), "medium"),
                "due_date": dd,
                "due_time": dt,
                "reminder_minutes": lead,
                "recurrence": rep_map.get(rep_var.get(), "daily"),
                "notify_desktop": v_desk.get(),
                "voice_enabled": v_voice.get(),
                "notify_telegram": v_tg.get(),
                "notify_email": v_em.get(),
            }
            if existing:
                self.db.update_task(existing["id"], uid, payload)
            else:
                self.db.create_task(uid, payload)
            win.destroy()
            self._render_main_shell()

        tk.Button(btns, text=tr(self.lang, "preview_voice"), font=self.f(9), bg=self.c("bg"), fg=self.c("text"), relief="flat", padx=10, pady=6, command=preview).pack(side="left")
        tk.Button(btns, text=tr(self.lang, "save"), font=self.f(9, "bold"), bg=self.c("accent"), fg="#ffffff", relief="flat", padx=18, pady=6, command=save_task).pack(side="right")
        tk.Button(btns, text=tr(self.lang, "cancel"), font=self.f(9), bg=self.c("bg"), fg=self.c("text"), relief="flat", padx=12, pady=6, command=win.destroy).pack(side="right", padx=6)

    # ------------------------------------------------------------------
    # MONTHLY CALENDAR VIEW
    # ------------------------------------------------------------------

    def _render_calendar(self, parent: tk.Frame) -> None:
        assert self.current_user is not None
        tasks = self.db.list_tasks(self.current_user["id"])

        nav = tk.Frame(parent, bg=self.c("bg"))
        nav.pack(fill="x", pady=(0, 10))

        def shift_month(delta: int) -> None:
            m = self.cal_month + delta
            y = self.cal_year
            if m < 1:
                m = 12
                y -= 1
            elif m > 12:
                m = 1
                y += 1
            self.cal_month, self.cal_year = m, y
            self._render_main_shell()

        today_str = datetime.date.today().strftime("%Y-%m-%d")

        def jump_today() -> None:
            td = datetime.date.today()
            self.cal_year, self.cal_month = td.year, td.month
            self.cal_selected = td.strftime("%Y-%m-%d")
            self._render_main_shell()

        tk.Button(nav, text=tr(self.lang, "cal_prev"), font=self.f(10), bg=self.c("card"), fg=self.c("text"), relief="flat", padx=10, pady=4, cursor="hand2", command=lambda: shift_month(-1)).pack(side="left")
        m_name = MONTHS_FULL.get(self.lang, MONTHS_FULL["en"])[self.cal_month - 1]
        tk.Label(nav, text=f"{m_name} {self.cal_year}", font=self.f(14, "bold"), bg=self.c("bg"), fg=self.c("text")).pack(side="left", padx=16)
        tk.Button(nav, text=tr(self.lang, "cal_next"), font=self.f(10), bg=self.c("card"), fg=self.c("text"), relief="flat", padx=10, pady=4, cursor="hand2", command=lambda: shift_month(1)).pack(side="left")
        tk.Button(nav, text=tr(self.lang, "filter_today"), font=self.f(10, "bold"), bg=self.c("card"), fg=self.c("accent_text"), relief="flat", padx=12, pady=4, cursor="hand2", command=jump_today).pack(side="left", padx=(10, 0))

        grid = tk.Frame(parent, bg=self.c("card"), padx=10, pady=10, highlightthickness=1, highlightbackground=self.c("border"))
        grid.pack(fill="x")
        for idx, dname in enumerate(WEEKDAYS_SHORT.get(self.lang, WEEKDAYS_SHORT["en"])):
            grid.columnconfigure(idx, weight=1)
            tk.Label(grid, text=dname, font=self.f(10, "bold"), bg=self.c("card"), fg=self.c("muted"), pady=4).grid(row=0, column=idx)

        weeks = calendar.monthcalendar(self.cal_year, self.cal_month)
        by_day: Dict[str, int] = {}
        for t in tasks:
            by_day[t["due_date"]] = by_day.get(t["due_date"], 0) + 1

        for r, week in enumerate(weeks, start=1):
            for c_idx, day_num in enumerate(week):
                if day_num == 0:
                    tk.Label(grid, text="", bg=self.c("card")).grid(row=r, column=c_idx, padx=2, pady=2)
                    continue
                dstr = f"{self.cal_year:04d}-{self.cal_month:02d}-{day_num:02d}"
                cnt = by_day.get(dstr, 0)
                selected = dstr == self.cal_selected
                is_today = dstr == today_str
                label = f"{day_num}\n({cnt})" if cnt else str(day_num)
                tk.Button(
                    grid,
                    text=label,
                    font=self.f(10, "bold" if (selected or is_today) else "normal"),
                    bg=self.c("accent") if selected else (self.c("accent_soft") if cnt else self.c("bg")),
                    fg="#ffffff" if selected else (self.c("accent_text") if is_today else self.c("text")),
                    relief="solid" if (is_today and not selected) else "flat",
                    bd=1 if (is_today and not selected) else 0,
                    height=2,
                    cursor="hand2",
                    command=lambda ds=dstr: self._select_cal_day(ds),
                ).grid(row=r, column=c_idx, sticky="nsew", padx=2, pady=2)

        # Selected day task list
        day_card = tk.Frame(parent, bg=self.c("card"), padx=16, pady=12, highlightthickness=1, highlightbackground=self.c("border"))
        day_card.pack(fill="both", expand=True, pady=(12, 0))
        top_d = tk.Frame(day_card, bg=self.c("card"))
        top_d.pack(fill="x", pady=(0, 8))
        tk.Label(top_d, text=self.cal_selected, font=self.f(12, "bold"), bg=self.c("card"), fg=self.c("text")).pack(side="left")
        tk.Button(
            top_d,
            text=f"+ {tr(self.lang, 'cal_add_day')}",
            font=self.f(10, "bold"),
            bg=self.c("accent"),
            fg="#ffffff",
            relief="flat",
            padx=12,
            pady=5,
            cursor="hand2",
            command=lambda: self._open_task_modal(None, preset_date=self.cal_selected),
        ).pack(side="right")

        day_tasks = [t for t in tasks if t["due_date"] == self.cal_selected]
        if not day_tasks:
            tk.Label(day_card, text=tr(self.lang, "cal_no_day"), font=self.f(10), bg=self.c("card"), fg=self.c("muted"), pady=18).pack()
        else:
            for t in sorted(day_tasks, key=lambda x: x["due_time"]):
                drow = tk.Frame(day_card, bg=self.c("card"), pady=4)
                drow.pack(fill="x")
                done = t["status"] == "completed"
                tk.Button(
                    drow,
                    text="✓" if done else "○",
                    font=self.f(11, "bold"),
                    bg=self.c("card"),
                    fg=self.c("success") if done else self.c("muted"),
                    relief="flat",
                    cursor="hand2",
                    command=lambda tid=t["id"]: self._toggle_complete(tid),
                ).pack(side="left", padx=(0, 6))
                tk.Label(
                    drow,
                    text=f"{t['due_time']}  ·  {t['title']}",
                    font=self.f(10),
                    bg=self.c("card"),
                    fg=self.c("muted") if done else self.c("text"),
                    anchor="w",
                ).pack(side="left", fill="x", expand=True)
                tk.Button(
                    drow,
                    text=tr(self.lang, "edit"),
                    font=self.f(9),
                    bg=self.c("bg"),
                    fg=self.c("text"),
                    relief="flat",
                    padx=7,
                    pady=2,
                    cursor="hand2",
                    command=lambda tk_item=t: self._open_task_modal(tk_item),
                ).pack(side="right", padx=(4, 0))
                tk.Button(
                    drow,
                    text=tr(self.lang, "speak"),
                    font=self.f(9),
                    bg=self.c("bg"),
                    fg=self.c("accent_text"),
                    relief="flat",
                    padx=7,
                    pady=2,
                    cursor="hand2",
                    command=lambda tk_item=t: self.voice.speak_async(
                        format_reminder_text(tk_item["title"], tk_item["due_date"], tk_item["due_time"], self.lang),
                        self.lang,
                    ),
                ).pack(side="right")

    def _select_cal_day(self, dstr: str) -> None:
        self.cal_selected = dstr
        self._render_main_shell()

    # ------------------------------------------------------------------
    # NOTEPAD VIEW
    # ------------------------------------------------------------------

    def _render_notepad(self, parent: tk.Frame) -> None:
        assert self.current_user is not None
        uid = self.current_user["id"]
        notes = self.db.list_notes(uid)
        tasks = self.db.list_tasks(uid)

        split = tk.Frame(parent, bg=self.c("bg"))
        split.pack(fill="both", expand=True)
        split.columnconfigure(0, weight=1, minsize=270)
        split.columnconfigure(1, weight=3, minsize=420)
        split.rowconfigure(0, weight=1)

        left = tk.Frame(split, bg=self.c("card"), padx=12, pady=12, highlightthickness=1, highlightbackground=self.c("border"))
        left.grid(row=0, column=0, sticky="nsew", padx=(0, 10))
        tk.Button(
            left,
            text=tr(self.lang, "note_new"),
            font=self.f(9, "bold"),
            bg=self.c("accent"),
            fg="#ffffff",
            relief="flat",
            pady=6,
            cursor="hand2",
            command=self._create_new_note,
        ).pack(side="top", fill="x", pady=(0, 8))

        def _fmt_ts(iso_val: str) -> str:
            raw = (iso_val or "").strip()
            if not raw:
                return ""
            try:
                dt = datetime.datetime.fromisoformat(raw.replace("Z", "+00:00"))
                return dt.strftime("%Y-%m-%d %H:%M:%S")
            except ValueError:
                return raw.replace("T", " ")[:19]

        def _fmt_ts_compact(iso_val: str) -> str:
            full = _fmt_ts(iso_val)
            return full[5:16] if len(full) >= 16 else full

        note_search_ph = f"{tr(self.lang, 'search')}..."
        note_has_ph = [True]
        note_search_var = tk.StringVar(value=note_search_ph)
        note_search_e = tk.Entry(
            left,
            textvariable=note_search_var,
            font=self.f(10),
            bg=self.c("input_bg"),
            fg=self.c("muted"),
            insertbackground=self.c("text"),
            relief="flat",
            highlightthickness=1,
            highlightbackground=self.c("border"),
        )
        note_search_e.pack(side="top", fill="x", ipady=4, pady=(0, 8))

        def _ns_in(_e: Any) -> None:
            if note_has_ph[0]:
                note_has_ph[0] = False
                note_search_var.set("")
                note_search_e.config(fg=self.c("text"))

        def _ns_out(_e: Any) -> None:
            if not note_search_var.get().strip():
                note_has_ph[0] = True
                note_search_e.config(fg=self.c("muted"))
                note_search_var.set(note_search_ph)

        note_search_e.bind("<FocusIn>", _ns_in)
        note_search_e.bind("<FocusOut>", _ns_out)

        lb_wrap = tk.Frame(left, bg=self.c("input_bg"), highlightthickness=1, highlightbackground=self.c("border"))
        lb_wrap.pack(side="top", fill="both", expand=True)
        lb = tk.Listbox(
            lb_wrap,
            font=self.f(10),
            height=8,
            bg=self.c("input_bg"),
            fg=self.c("text"),
            selectbackground=self.c("accent_soft"),
            selectforeground=self.c("accent_text"),
            activestyle="none",
            relief="flat",
            highlightthickness=0,
        )
        lb_sb = ttk.Scrollbar(lb_wrap, orient="vertical", command=lb.yview)
        lb_hsb = ttk.Scrollbar(lb_wrap, orient="horizontal", command=lb.xview)
        lb.configure(yscrollcommand=lb_sb.set, xscrollcommand=lb_hsb.set)
        lb_hsb.pack(side="bottom", fill="x")
        lb_sb.pack(side="right", fill="y")
        lb.pack(side="left", fill="both", expand=True)

        shown_notes: List[Dict[str, Any]] = []

        def populate_notes(*_args: Any) -> None:
            shown_notes.clear()
            lb.delete(0, "end")
            q = "" if note_has_ph[0] else note_search_var.get().strip().lower()
            selected_idx: Optional[int] = None
            for n in notes:
                if q and q not in n["title"].lower() and q not in n["content"].lower():
                    continue
                idx = len(shown_notes)
                shown_notes.append(n)
                prefix = "★ " if n["pinned"] else ""
                short_title = n["title"].strip() or tr(self.lang, "note_untitled")
                if len(short_title) > 20:
                    short_title = short_title[:19] + "…"
                ts_short = _fmt_ts_compact(str(n.get("updated_at") or n.get("created_at") or ""))
                stamp = f" · {ts_short}" if ts_short else ""
                lb.insert("end", f"{prefix}{short_title}{stamp}")
                if self.selected_note_id == n["id"]:
                    selected_idx = idx
            if selected_idx is not None:
                lb.selection_set(selected_idx)
                lb.see(selected_idx)

        note_search_var.trace_add("write", populate_notes)

        def on_pick(_event: Any) -> None:
            sel = lb.curselection()
            if sel and sel[0] < len(shown_notes):
                picked_id = shown_notes[sel[0]]["id"]
                if picked_id != self.selected_note_id:
                    self.selected_note_id = picked_id
                    self._render_main_shell()

        lb.bind("<<ListboxSelect>>", on_pick)

        right = tk.Frame(split, bg=self.c("card"), padx=14, pady=12, highlightthickness=1, highlightbackground=self.c("border"))
        right.grid(row=0, column=1, sticky="nsew")
        active = next((n for n in notes if n["id"] == self.selected_note_id), notes[0] if notes else None)
        populate_notes()
        if not active:
            tk.Label(right, text=tr(self.lang, "note_empty"), font=self.f(11), bg=self.c("card"), fg=self.c("muted"), pady=60).pack()
            return

        self.selected_note_id = active["id"]
        # Pack bottom button bar FIRST so ALL 5 icons + task link dropdown are ALWAYS visible
        opts = tk.Frame(right, bg=self.c("card"))
        opts.pack(side="bottom", fill="x", pady=(8, 0))

        title_e = tk.Entry(right, font=self.f(12, "bold"), bg=self.c("input_bg"), fg=self.c("text"), insertbackground=self.c("text"), relief="flat", highlightthickness=1, highlightbackground=self.c("border"))
        title_e.insert(0, active["title"])
        title_e.pack(side="top", fill="x", ipady=5, pady=(0, 4))

        created_lbl = _fmt_ts(str(active.get("created_at") or ""))
        updated_lbl = _fmt_ts(str(active.get("updated_at") or active.get("created_at") or ""))
        meta_text = (
            f"የተጻፈበት፦ {created_lbl}   ·   የተቀመጠበት፦ {updated_lbl}"
            if self.lang == "am"
            else f"Created: {created_lbl}   ·   Saved: {updated_lbl}"
        )
        meta_row = tk.Frame(right, bg=self.c("card"))
        meta_row.pack(side="top", fill="x", pady=(0, 6))
        meta_lbl = tk.Label(
            meta_row,
            text=meta_text,
            font=self.f(9),
            bg=self.c("card"),
            fg=self.c("muted"),
            anchor="w",
        )
        meta_lbl.pack(side="left")
        wc_lbl = tk.Label(
            meta_row,
            text="",
            font=self.f(9),
            bg=self.c("card"),
            fg=self.c("muted"),
            anchor="e",
        )
        wc_lbl.pack(side="right")

        body_wrap = tk.Frame(right, bg=self.c("input_bg"), highlightthickness=1, highlightbackground=self.c("border"))
        body_wrap.pack(side="top", fill="both", expand=True)
        body_t = tk.Text(body_wrap, font=self.f(11), height=8, width=30, bg=self.c("input_bg"), fg=self.c("text"), insertbackground=self.c("text"), relief="flat", wrap="word", padx=8, pady=8)
        body_sb = ttk.Scrollbar(body_wrap, orient="vertical", command=body_t.yview)
        body_t.configure(yscrollcommand=body_sb.set)
        body_t.insert("1.0", active["content"])
        body_t.pack(side="left", fill="both", expand=True)
        body_sb.pack(side="right", fill="y")

        def _update_wc(_event: Any = None) -> None:
            txt = body_t.get("1.0", "end-1c")
            words = len(txt.split()) if txt.strip() else 0
            chars = len(txt)
            wc_lbl.config(
                text=(f"{words} ቃላት · {chars} ፊደላት" if self.lang == "am" else f"{words} words · {chars} chars")
            )

        body_t.bind("<KeyRelease>", _update_wc)
        _update_wc()
        task_map: Dict[str, Optional[int]] = {tr(self.lang, "note_none"): None}
        for tk_item in tasks:
            lbl = f"{tk_item['title']} ({tk_item['due_date']})"
            if lbl in task_map:
                lbl = f"{lbl} #{tk_item['id']}"
            task_map[lbl] = tk_item["id"]
        cur_link_label = next((lbl for lbl, tid in task_map.items() if tid == active["task_id"]), tr(self.lang, "note_none"))
        link_var = tk.StringVar(value=cur_link_label)
        link_cb = ttk.Combobox(opts, textvariable=link_var, values=list(task_map.keys()), width=20, state="readonly")
        link_cb.pack(side="left", padx=(0, 6))

        def _refresh_meta_label(updated_row: Optional[Dict[str, Any]]) -> str:
            upd = _fmt_ts(str(updated_row.get("updated_at") if updated_row else ""))
            txt = (
                f"የተጻፈበት፦ {created_lbl}   ·   የተቀመጠበት፦ {upd or updated_lbl}"
                if self.lang == "am"
                else f"Created: {created_lbl}   ·   Saved: {upd or updated_lbl}"
            )
            try:
                if meta_lbl.winfo_exists():
                    meta_lbl.config(text=txt)
            except tk.TclError:
                pass
            return txt

        def _on_link_selected(_event: Any) -> None:
            clean_title = title_e.get().strip() or tr(self.lang, "note_untitled")
            updated = self.db.update_note(
                active["id"],
                uid,
                {
                    "title": clean_title,
                    "content": body_t.get("1.0", "end-1c"),
                    "task_id": task_map.get(link_var.get()),
                },
            )
            _refresh_meta_label(updated)

        link_cb.bind("<<ComboboxSelected>>", _on_link_selected)

        def save_note() -> None:
            clean_title = title_e.get().strip() or tr(self.lang, "note_untitled")
            updated = self.db.update_note(
                active["id"],
                uid,
                {
                    "title": clean_title,
                    "content": body_t.get("1.0", "end-1c"),
                    "task_id": task_map.get(link_var.get()),
                },
            )
            saved_at = _fmt_ts(str(updated.get("updated_at") if updated else ""))
            done_msg = (
                f"{tr(self.lang, 'note_saved')}\n{'የተቀመጠበት፦ ' if self.lang == 'am' else 'Saved at: '}{saved_at}"
                if saved_at
                else tr(self.lang, "note_saved")
            )
            messagebox.showinfo(tr(self.lang, "brand_short"), done_msg)
            self._render_main_shell()

        def toggle_pin() -> None:
            clean_title = title_e.get().strip() or tr(self.lang, "note_untitled")
            self.db.update_note(
                active["id"],
                uid,
                {
                    "title": clean_title,
                    "content": body_t.get("1.0", "end-1c"),
                    "task_id": task_map.get(link_var.get()),
                    "pinned": not bool(active["pinned"]),
                },
            )
            self._render_main_shell()

        def _read_btn_label(speaking: bool) -> str:
            if speaking:
                return "■ ድምፅ አቁም" if self.lang == "am" else "■ Stop"
            return f"▶ {tr(self.lang, 'note_read')}"

        def _sync_read_btn() -> None:
            try:
                if not read_btn.winfo_exists():
                    return
                if self.voice.is_speaking:
                    read_btn.config(
                        text=_read_btn_label(True),
                        bg=self.c("accent_soft"),
                        fg=self.c("accent_text"),
                    )
                    self.root.after(250, _sync_read_btn)
                else:
                    read_btn.config(
                        text=_read_btn_label(False),
                        bg=self.c("bg"),
                        fg=self.c("text"),
                    )
            except tk.TclError:
                return

        def toggle_read_aloud() -> None:
            if self.voice.is_speaking:
                self.voice.stop()
                _sync_read_btn()
                return
            t_txt = title_e.get().strip()
            b_txt = body_t.get("1.0", "end-1c").strip()
            speech_text = f"{t_txt}. {b_txt}" if (t_txt and b_txt) else (b_txt or t_txt)
            if not speech_text:
                messagebox.showinfo(
                    tr(self.lang, "brand_short"),
                    "ምንም የሚነበብ ጽሁፍ የለም።" if self.lang == "am" else "Nothing to read aloud yet.",
                )
                return
            settings = self.db.get_settings(uid)
            self.voice.speak_async(
                speech_text,
                self.lang,
                gender=settings.get("voice_gender", "female"),
                rate=float(settings.get("voice_rate", 1.0)),
            )
            _sync_read_btn()

        def export_txt() -> None:
            cur_title = title_e.get().strip() or tr(self.lang, "note_untitled")
            safe_name = "".join(ch if ch.isalnum() or ch in (" ", "-", "_") else "_" for ch in cur_title[:36]).strip() or "note"
            path = filedialog.asksaveasfilename(defaultextension=".txt", initialfile=f"{safe_name}.txt")
            if path:
                try:
                    cur_meta = meta_lbl.cget("text")
                    header_lines = [
                        cur_title,
                        cur_meta,
                        "",
                        body_t.get("1.0", "end-1c"),
                    ]
                    Path(path).write_text("\n".join(header_lines), encoding="utf-8")
                    ok_msg = (
                        f"ማስታወሻው በትክክል ወርዷል።\n{path}"
                        if self.lang == "am"
                        else f"Note exported successfully.\n{path}"
                    )
                    messagebox.showinfo(tr(self.lang, "brand_short"), ok_msg)
                except OSError as exc:
                    err_e = f"ማስቀመጥ አልተሳካም፦ {exc}" if self.lang == "am" else f"Export failed: {exc}"
                    messagebox.showerror(tr(self.lang, "brand_short"), err_e)

        def delete_note() -> None:
            prompt = (
                "ይህን ማስታወሻ በእርግጥ መሰረዝ ይፈልጋሉ?"
                if self.lang == "am"
                else "Are you sure you want to delete this note?"
            )
            if messagebox.askyesno(tr(self.lang, "brand_short"), prompt):
                self.voice.stop()
                self.db.delete_note(active["id"], uid)
                self.selected_note_id = None
                self._render_main_shell()

        is_pinned = bool(active["pinned"])
        pin_text = ("★ ንቀል" if is_pinned else "☆ ሰካ") if self.lang == "am" else ("★ Unpin" if is_pinned else "☆ Pin")
        save_text = f"✓ {tr(self.lang, 'save')}"
        del_text = f"✕ {tr(self.lang, 'delete')}"
        exp_text = f"↓ {tr(self.lang, 'note_export')}"

        tk.Button(
            opts,
            text=save_text,
            font=self.f(9, "bold"),
            bg=self.c("accent"),
            fg="#ffffff",
            activebackground=self.c("accent_hover"),
            activeforeground="#ffffff",
            relief="flat",
            cursor="hand2",
            padx=11,
            pady=5,
            command=save_note,
        ).pack(side="right", padx=(3, 0))
        tk.Button(
            opts,
            text=del_text,
            font=self.f(9, "bold"),
            bg=self.c("danger"),
            fg="#ffffff",
            relief="flat",
            cursor="hand2",
            padx=9,
            pady=5,
            command=delete_note,
        ).pack(side="right", padx=3)
        tk.Button(
            opts,
            text=exp_text,
            font=self.f(9),
            bg=self.c("bg"),
            fg=self.c("text"),
            relief="flat",
            highlightthickness=1,
            highlightbackground=self.c("border"),
            cursor="hand2",
            padx=8,
            pady=5,
            command=export_txt,
        ).pack(side="right", padx=3)
        read_btn = tk.Button(
            opts,
            text=_read_btn_label(self.voice.is_speaking),
            font=self.f(9),
            bg=self.c("accent_soft") if self.voice.is_speaking else self.c("bg"),
            fg=self.c("accent_text") if self.voice.is_speaking else self.c("text"),
            relief="flat",
            highlightthickness=1,
            highlightbackground=self.c("border"),
            cursor="hand2",
            padx=8,
            pady=5,
            command=toggle_read_aloud,
        )
        read_btn.pack(side="right", padx=3)
        if self.voice.is_speaking:
            self.root.after(250, _sync_read_btn)
        tk.Button(
            opts,
            text=pin_text,
            font=self.f(9, "bold" if is_pinned else "normal"),
            bg=self.c("accent_soft") if is_pinned else self.c("bg"),
            fg=self.c("accent_text") if is_pinned else self.c("text"),
            relief="flat",
            highlightthickness=1,
            highlightbackground=self.c("accent") if is_pinned else self.c("border"),
            cursor="hand2",
            padx=8,
            pady=5,
            command=toggle_pin,
        ).pack(side="right", padx=3)

    def _create_new_note(self) -> None:
        if self.current_user:
            n = self.db.create_note(self.current_user["id"], tr(self.lang, "note_untitled"))
            self.selected_note_id = n["id"]
            self._render_main_shell()

    # ------------------------------------------------------------------
    # ALERTS LOG VIEW
    # ------------------------------------------------------------------

    def _render_alerts(self, parent: tk.Frame) -> None:
        assert self.current_user is not None
        uid = self.current_user["id"]
        settings = self.db.get_settings(uid)

        ctrl = tk.Frame(parent, bg=self.c("bg"))
        ctrl.pack(fill="x", pady=(0, 10))

        def test_voice() -> None:
            phrase = "ሰላም፣ የአማርኛ የድምፅ ማሳሰቢያዎ በትክክል እየሠራ ነው።" if self.lang == "am" else "Hello, your English voice reminder alert is working properly."
            self.voice.speak_async(phrase, self.lang, gender=settings.get("voice_gender", "female"), rate=float(settings.get("voice_rate", 1.0)))
            self.db.add_log(uid, None, "የድምፅ ሙከራ" if self.lang == "am" else "Voice Test", "voice", "sent", phrase)
            self._render_main_shell()

        def test_desktop() -> None:
            msg = "የኮምፒውተር ማሳወቂያዎ በትክክል እየሠራ ነው።" if self.lang == "am" else "Your desktop notification is working properly."
            ok, detail = DesktopNotificationService.notify(tr(self.lang, "brand_short"), msg)
            self.db.add_log(uid, None, "የኮምፒውተር ሙከራ" if self.lang == "am" else "Desktop Test", "desktop", "sent" if ok else "failed", msg, None if ok else detail)
            messagebox.showinfo(tr(self.lang, "brand_short"), detail)
            self._render_main_shell()

        def clear_all() -> None:
            logs_now = self.db.list_logs(uid)
            if not logs_now:
                return
            prompt = (
                "ሁሉንም የማሳወቂያ ታሪክ በእርግጥ ማጽዳት ይፈልጋሉ?"
                if self.lang == "am"
                else "Are you sure you want to clear all alert logs?"
            )
            if messagebox.askyesno(tr(self.lang, "brand_short"), prompt):
                self.db.clear_logs(uid)
                self._render_main_shell()

        def retry_queued() -> None:
            def _w() -> None:
                sent_n = self.scheduler.flush_outbox(force_online_check=True)
                msg = (
                    f"{sent_n} የተጠራቀመ መልእክት ተልኳል።"
                    if self.lang == "am"
                    else f"Delivered {sent_n} queued notification(s)."
                )
                self._safe_after(0, lambda m=msg: (messagebox.showinfo(tr(self.lang, "brand_short"), m), self._render_main_shell()))

            threading.Thread(target=_w, daemon=True).start()

        tk.Button(
            ctrl,
            text=f"▶ {tr(self.lang, 'test_voice')}",
            font=self.f(9, "bold"),
            bg=self.c("accent"),
            fg="#ffffff",
            activebackground=self.c("accent_hover"),
            activeforeground="#ffffff",
            relief="flat",
            cursor="hand2",
            padx=12,
            pady=6,
            command=test_voice,
        ).pack(side="left", padx=(0, 6))
        tk.Button(
            ctrl,
            text=f"→ {tr(self.lang, 'test_desktop')}",
            font=self.f(9),
            bg=self.c("card"),
            fg=self.c("text"),
            relief="flat",
            highlightthickness=1,
            highlightbackground=self.c("border"),
            cursor="hand2",
            padx=12,
            pady=6,
            command=test_desktop,
        ).pack(side="left", padx=(0, 6))
        queued_cnt = self.db.count_outbox(uid)
        if queued_cnt > 0:
            q_lbl = f"↻ Retry Queued ({queued_cnt})" if self.lang == "en" else f"↻ የተጠራቀሙትን ላክ ({queued_cnt})"
            tk.Button(
                ctrl,
                text=q_lbl,
                font=self.f(9, "bold"),
                bg=self.c("warning"),
                fg="#ffffff",
                relief="flat",
                cursor="hand2",
                padx=12,
                pady=6,
                command=retry_queued,
            ).pack(side="left", padx=(0, 6))
        tk.Button(
            ctrl,
            text=f"✕ {tr(self.lang, 'clear_log')}",
            font=self.f(9, "bold"),
            bg=self.c("card"),
            fg=self.c("danger"),
            relief="flat",
            highlightthickness=1,
            highlightbackground=self.c("border"),
            cursor="hand2",
            padx=12,
            pady=6,
            command=clear_all,
        ).pack(side="right")

        logs = self.db.list_logs(uid)
        sent_cnt = sum(1 for l in logs if l["status"] == "sent")
        fail_cnt = sum(1 for l in logs if l["status"] == "failed")

        # Pack bottom summary bar FIRST so it is ALWAYS visible regardless of window height
        foot = tk.Frame(parent, bg=self.c("bg"), pady=8)
        foot.pack(side="bottom", fill="x")
        summary_txt = (
            f"ጠቅላላ፦ {len(logs)}  ·  ተልኳል፦ {sent_cnt}  ·  አልተሳካም፦ {fail_cnt}  ·  በተራ ላይ፦ {queued_cnt}"
            if self.lang == "am"
            else f"Total: {len(logs)}  ·  Sent: {sent_cnt}  ·  Failed: {fail_cnt}  ·  Queued: {queued_cnt}"
        )
        tk.Label(foot, text=summary_txt, font=self.f(9), bg=self.c("bg"), fg=self.c("muted")).pack(side="left")
        tk.Button(
            foot,
            text=("↻ አድስ" if self.lang == "am" else "↻ Refresh"),
            font=self.f(9),
            bg=self.c("card"),
            fg=self.c("text"),
            relief="flat",
            highlightthickness=1,
            highlightbackground=self.c("border"),
            cursor="hand2",
            padx=10,
            pady=4,
            command=self._render_main_shell,
        ).pack(side="right")

        alert_wrap = tk.Frame(parent, bg=self.c("card"), highlightthickness=1, highlightbackground=self.c("border"))
        alert_wrap.pack(side="top", fill="both", expand=True)
        cols = ("time", "task", "channel", "status", "msg")
        tree = ttk.Treeview(alert_wrap, columns=cols, show="headings", height=6)
        alert_sb = ttk.Scrollbar(alert_wrap, orient="vertical", command=tree.yview)
        alert_hsb = ttk.Scrollbar(alert_wrap, orient="horizontal", command=tree.xview)
        tree.configure(yscrollcommand=alert_sb.set, xscrollcommand=alert_hsb.set)
        tree.tag_configure("sent", foreground="#047857" if self.theme_name == "light" else "#34d399")
        tree.tag_configure("failed", foreground="#dc2626" if self.theme_name == "light" else "#f87171")
        tree.tag_configure("queued", foreground="#b45309" if self.theme_name == "light" else "#fbbf24")
        tree.tag_configure("skipped", foreground=self.c("muted"))
        for cid, lkey, w, mw in (
            ("time", "col_time", 150, 125),
            ("task", "col_task", 170, 110),
            ("channel", "col_channel", 90, 75),
            ("status", "col_result", 95, 75),
            ("msg", "col_msg", 360, 180),
        ):
            tree.heading(cid, text=tr(self.lang, lkey))
            tree.column(cid, width=w, minwidth=mw, anchor="w", stretch=(cid == "msg"))
        alert_hsb.pack(side="bottom", fill="x")
        alert_sb.pack(side="right", fill="y")
        tree.pack(side="left", fill="both", expand=True)

        if not logs:
            empty_txt = (
                "ምንም የማሳወቂያ ታሪክ የለም — ከላይ «▶ የድምፅ ፍተሻ» ወይም «→ ማሳወቂያ ሞክር» ይጫኑ።"
                if self.lang == "am"
                else "No alert history yet — try 'Test Voice Alert' or 'Test Notification' above."
            )
            tk.Label(
                alert_wrap,
                text=empty_txt,
                font=self.f(11),
                bg=self.c("card"),
                fg=self.c("muted"),
                padx=20,
                pady=12,
            ).place(relx=0.5, rely=0.5, anchor="center")
        else:
            for log in logs:
                st = str(log["status"] or "")
                tag = st if st in ("sent", "failed", "queued", "skipped") else "normal"
                tree.insert(
                    "",
                    "end",
                    tags=(tag,),
                    values=(
                        log["created_at"].replace("T", " "),
                        log["task_title"],
                        CHANNEL_LABELS[self.lang].get(log["channel"], log["channel"]),
                        STATUS_LABELS[self.lang].get(st, st),
                        log["error_detail"] or log["message"],
                    ),
                )

    # ------------------------------------------------------------------
    # SETTINGS VIEW (SCROLLABLE, BILINGUAL, AUTO-DETECT EMAIL)
    # ------------------------------------------------------------------

    def _render_settings(self, parent: tk.Frame) -> None:
        assert self.current_user is not None
        uid = self.current_user["id"]
        s = self.db.get_settings(uid, include_env_fallback=False)

        canvas = tk.Canvas(parent, bg=self.c("bg"), highlightthickness=0)
        sb = ttk.Scrollbar(parent, orient="vertical", command=canvas.yview)
        inner = tk.Frame(canvas, bg=self.c("bg"))
        inner.bind("<Configure>", lambda _e: canvas.configure(scrollregion=canvas.bbox("all")))
        win_id = canvas.create_window((0, 0), window=inner, anchor="nw")
        canvas.bind("<Configure>", lambda e: canvas.itemconfig(win_id, width=e.width))
        canvas.configure(yscrollcommand=sb.set)
        canvas.pack(side="left", fill="both", expand=True)
        sb.pack(side="right", fill="y")

        def _on_wheel(event: Any) -> None:
            if not canvas.winfo_exists():
                return
            if getattr(event, "num", None) == 4:
                canvas.yview_scroll(-1, "units")
            elif getattr(event, "num", None) == 5:
                canvas.yview_scroll(1, "units")
            elif getattr(event, "delta", 0):
                canvas.yview_scroll(int(-1 * (event.delta / 120)) or (-1 if event.delta > 0 else 1), "units")

        def _bind_wheel(_e: Any) -> None:
            canvas.bind_all("<MouseWheel>", _on_wheel)
            canvas.bind_all("<Button-4>", _on_wheel)
            canvas.bind_all("<Button-5>", _on_wheel)

        def _unbind_wheel(_e: Any = None) -> None:
            try:
                canvas.unbind_all("<MouseWheel>")
                canvas.unbind_all("<Button-4>")
                canvas.unbind_all("<Button-5>")
            except Exception:
                pass

        canvas.bind("<Enter>", _bind_wheel)
        canvas.bind("<Leave>", _unbind_wheel)
        canvas.bind("<Destroy>", _unbind_wheel)

        def section(title_key: str) -> tk.Frame:
            box = tk.Frame(inner, bg=self.c("card"), padx=20, pady=14, highlightthickness=1, highlightbackground=self.c("border"))
            box.pack(fill="x", pady=(0, 12))
            tk.Label(box, text=tr(self.lang, title_key), font=self.f(11, "bold"), bg=self.c("card"), fg=self.c("text"), anchor="w").pack(fill="x", pady=(0, 8))
            return box

        def labeled_entry(p: tk.Widget, label_key: str, val: str, show: str = "") -> tk.Entry:
            row = tk.Frame(p, bg=self.c("card"))
            row.pack(fill="x", pady=3)
            tk.Label(row, text=tr(self.lang, label_key), font=self.f(9), bg=self.c("card"), fg=self.c("muted"), width=34, anchor="w").pack(side="left")
            e = tk.Entry(row, font=self.f(9), show=show, bg=self.c("input_bg"), fg=self.c("text"), relief="flat", highlightthickness=1, highlightbackground=self.c("border"))
            e.insert(0, val)
            e.pack(side="left", fill="x", expand=True, ipady=4)
            return e

        # 1. General
        sec1 = section("sec_general")
        lead_e = labeled_entry(sec1, "field_default_lead", str(s.get("default_reminder_minutes", 5)))
        quiet_var = tk.BooleanVar(value=bool(s.get("quiet_hours_enabled", False)))
        tk.Checkbutton(sec1, text=tr(self.lang, "enable_quiet"), variable=quiet_var, font=self.f(9), bg=self.c("card"), fg=self.c("text"), selectcolor=self.c("card"), anchor="w").pack(fill="x", pady=(4, 2))
        qs_e = labeled_entry(sec1, "quiet_start", str(s.get("quiet_hours_start", "22:00")))
        qe_e = labeled_entry(sec1, "quiet_end", str(s.get("quiet_hours_end", "07:00")))

        # 2. Voice
        sec2 = section("sec_voice")
        voice_var = tk.BooleanVar(value=bool(s.get("voice_enabled", True)))
        tk.Checkbutton(sec2, text=tr(self.lang, "enable_voice"), variable=voice_var, font=self.f(9), bg=self.c("card"), fg=self.c("text"), selectcolor=self.c("card"), anchor="w").pack(fill="x")
        desk_var = tk.BooleanVar(value=bool(s.get("desktop_notifications_enabled", True)))
        tk.Checkbutton(sec2, text=tr(self.lang, "enable_desktop"), variable=desk_var, font=self.f(9), bg=self.c("card"), fg=self.c("text"), selectcolor=self.c("card"), anchor="w").pack(fill="x")
        gender_row = tk.Frame(sec2, bg=self.c("card"))
        gender_row.pack(fill="x", pady=4)
        tk.Label(gender_row, text=tr(self.lang, "voice_gender"), font=self.f(9), bg=self.c("card"), fg=self.c("muted"), width=34, anchor="w").pack(side="left")
        gender_map = {
            tr(self.lang, "voice_female"): "female",
            tr(self.lang, "voice_male"): "male",
        }
        cur_gender = str(s.get("voice_gender", "female"))
        gender_var = tk.StringVar(value=tr(self.lang, "voice_male" if cur_gender == "male" else "voice_female"))
        ttk.Combobox(gender_row, textvariable=gender_var, values=list(gender_map.keys()), width=20, state="readonly").pack(side="left")
        speed_e = labeled_entry(sec2, "voice_speed", str(s.get("voice_rate", 1.0)))

        # 3. Telegram
        sec3 = section("sec_telegram")
        tg_var = tk.BooleanVar(value=bool(s.get("telegram_enabled", False)))
        tk.Checkbutton(sec3, text=tr(self.lang, "enable_tg"), variable=tg_var, font=self.f(9), bg=self.c("card"), fg=self.c("text"), selectcolor=self.c("card"), anchor="w").pack(fill="x")
        cur_cid_hint = str(s.get("telegram_chat_id", "")).strip()
        tg_guide = (
            "1) Telegram በደህንነት ሕጉ ምክንያት በ Chat ID ብቻ መልእክት አይፈቅድም — @BotFather ላይ /newbot ብለው ነጻ Bot Token አንድ ጊዜ ያምጡ።\n"
            "2) Bot Token ን እዚህ አስቀምጠው (ወይም በ .env ፋይል TELEGRAM_BOT_TOKEN=... ብለው) በቦትዎ ላይ 'Start' ይጫኑ።\n"
            f"3) ከዚያ በኋላ ሁሉም ማሳሰቢያዎች በራሳቸው ወደ Chat ID{f' ({cur_cid_hint})' if cur_cid_hint else 'ዎ'} ይደርሳሉ!"
            if self.lang == "am"
            else "1) Telegram security requires a free Bot Token once from @BotFather (/newbot) — Chat ID alone cannot receive messages.\n"
            "2) Paste the Bot Token below once (or put TELEGRAM_BOT_TOKEN=... in a .env file next to main.py) and press Start on your bot.\n"
            f"3) After that, every scheduled reminder delivers automatically to your Chat ID{f' ({cur_cid_hint})' if cur_cid_hint else ''}!"
        )
        tk.Label(sec3, text=tg_guide, font=self.f(8), bg=self.c("accent_soft"), fg=self.c("accent_text"), wraplength=760, justify="left", anchor="w", padx=10, pady=6).pack(fill="x", pady=(4, 6))
        tg_chat_e = labeled_entry(sec3, "tg_chat_id", str(s.get("telegram_chat_id", "")))
        tg_tok_e = labeled_entry(sec3, "tg_token", "", show="•")
        eff_tok_preview = self.db.get_settings(uid).get("telegram_bot_token", "")
        if eff_tok_preview:
            tok_ready_txt = (
                f"Bot Token ዝግጁ ነው ({mask_secret(str(eff_tok_preview))}) — ለማቆየት ባዶ ይተዉት።"
                if self.lang == "am"
                else f"Bot Token ready ({mask_secret(str(eff_tok_preview))}) — leave blank to keep."
            )
            tk.Label(sec3, text=tok_ready_txt, font=self.f(8), bg=self.c("card"), fg=self.c("success"), anchor="w").pack(fill="x")

        tg_btns = tk.Frame(sec3, bg=self.c("card"), pady=6)
        tg_btns.pack(fill="x")

        def verify_tg_bot() -> None:
            raw_tok = tg_tok_e.get().strip() or self.db.get_settings(uid).get("telegram_bot_token", "")
            cur_lang = self.lang
            dlg_title = "ቴሌግራም" if cur_lang == "am" else "Telegram"

            def _w() -> None:
                ok, _info, msg = TelegramService.verify_bot(raw_tok, lang=cur_lang)
                if ok and raw_tok:
                    self.db.update_settings(uid, {"telegram_bot_token": raw_tok})
                self._safe_after(0, lambda o=ok, m=msg: messagebox.showinfo(dlg_title, m) if o else messagebox.showwarning(dlg_title, m))

            threading.Thread(target=_w, daemon=True).start()

        def find_tg_id() -> None:
            raw_tok = tg_tok_e.get().strip() or self.db.get_settings(uid).get("telegram_bot_token", "")
            cur_lang = self.lang
            dlg_title = "ቴሌግራም" if cur_lang == "am" else "Telegram"

            def _w() -> None:
                ok, chats, msg = TelegramService.find_chat_ids(raw_tok, lang=cur_lang)
                if ok and chats:
                    cid_found = chats[0]["chat_id"]
                    lbl_found = chats[0]["label"]
                    self.db.update_settings(uid, {"telegram_chat_id": cid_found, "telegram_bot_token": raw_tok})

                    def _apply() -> None:
                        if tg_chat_e.winfo_exists():
                            tg_chat_e.delete(0, "end")
                            tg_chat_e.insert(0, cid_found)
                        messagebox.showinfo(dlg_title, f"{msg}\n{lbl_found}: {cid_found}")

                    self._safe_after(0, _apply)
                else:
                    self._safe_after(0, lambda m=msg: messagebox.showwarning(dlg_title, m))

            threading.Thread(target=_w, daemon=True).start()

        def test_tg() -> None:
            eff = self.db.get_settings(uid)
            tok = tg_tok_e.get().strip() or eff.get("telegram_bot_token", "")
            cid = tg_chat_e.get().strip() or eff.get("telegram_chat_id", "")
            cur_lang = self.lang
            dlg_title = "ቴሌግራም" if cur_lang == "am" else "Telegram"
            now_dt = datetime.datetime.now()
            sample_title = "ኳስ" if cur_lang == "am" else "Football"
            sample_msg = format_reminder_text(sample_title, now_dt.strftime("%Y-%m-%d"), now_dt.strftime("%H:%M"), cur_lang)
            card_html = TelegramService.format_task_card(
                {
                    "title": sample_title,
                    "due_date": now_dt.strftime("%Y-%m-%d"),
                    "due_time": now_dt.strftime("%H:%M"),
                    "recurrence": "daily",
                    "description": "Telegram test notification" if cur_lang == "en" else "የቴሌግራም ሙከራ ማሳሰቢያ",
                },
                sample_msg,
                cur_lang,
            )

            def _w() -> None:
                ok, msg = TelegramService.send_message(tok, cid, card_html, parse_mode="HTML", lang=cur_lang)
                if ok and tok and cid:
                    self.db.update_settings(uid, {"telegram_enabled": True, "telegram_bot_token": tok, "telegram_chat_id": cid})
                log_title = "የቴሌግራም ሙከራ" if cur_lang == "am" else "Telegram Test"
                self.db.add_log(uid, None, log_title, "telegram", "sent" if ok else "failed", sample_msg, None if ok else msg)

                def _done() -> None:
                    if ok:
                        tg_var.set(True)
                        saved_note = (
                            "\n\nቴሌግራም በራስ-ሰር በርቶ ተቀምጧል — ከአሁን በኋላ ሁሉም ማሳሰቢያዎች ይደርሳሉ!"
                            if cur_lang == "am"
                            else "\n\nTelegram has been enabled and saved automatically — scheduled reminders will arrive automatically!"
                        )
                        messagebox.showinfo(dlg_title, f"{msg}{saved_note}")
                    else:
                        messagebox.showerror(dlg_title, msg)

                self._safe_after(0, _done)

            threading.Thread(target=_w, daemon=True).start()

        tk.Button(tg_btns, text=tr(self.lang, "verify_bot"), font=self.f(9), bg=self.c("bg"), fg=self.c("text"), relief="flat", padx=10, pady=5, command=verify_tg_bot).pack(side="left", padx=(0, 6))
        tk.Button(tg_btns, text=tr(self.lang, "find_chat_id"), font=self.f(9), bg=self.c("bg"), fg=self.c("text"), relief="flat", padx=10, pady=5, command=find_tg_id).pack(side="left", padx=(0, 6))
        tk.Button(tg_btns, text=tr(self.lang, "test_tg"), font=self.f(9, "bold"), bg=self.c("accent"), fg="#ffffff", relief="flat", padx=12, pady=5, command=test_tg).pack(side="left")

        # 4. Email
        sec4 = section("sec_email")
        em_var = tk.BooleanVar(value=bool(s.get("email_enabled", False)))
        tk.Checkbutton(sec4, text=tr(self.lang, "enable_email"), variable=em_var, font=self.f(9), bg=self.c("card"), fg=self.c("text"), selectcolor=self.c("card"), anchor="w").pack(fill="x")
        gmail_note = (
            "Gmail፡ መደበኛ የይለፍ ቃል አይሰራም። 2-Step Verification ያብሩ፣ ከዚያ https://myaccount.google.com/apppasswords ላይ 16-ፊደል App Password ፈጥረው እዚህ ያስገቡ (ክፍተት በራሱ ይወገዳል)።"
            if self.lang == "am"
            else "Gmail: Do not use your normal password. Enable 2-Step Verification, create a 16-char App Password at https://myaccount.google.com/apppasswords, and paste it below (spaces are removed automatically)."
        )
        tk.Label(sec4, text=gmail_note, font=self.f(8), bg=self.c("accent_soft"), fg=self.c("accent_text"), wraplength=760, justify="left", anchor="w", padx=10, pady=6).pack(fill="x", pady=(4, 6))
        em_to_e = labeled_entry(sec4, "email_to", str(s.get("email_recipient", "")))
        smtp_user_e = labeled_entry(sec4, "smtp_user", str(s.get("smtp_user", "")))
        smtp_pass_e = labeled_entry(sec4, "smtp_pass", "", show="•")
        if s.get("smtp_pass"):
            pw_ready_txt = (
                f"App Password ተቀምጧል ({mask_secret(str(s['smtp_pass']))}) — ለማቆየት ባዶ ይተዉት።"
                if self.lang == "am"
                else f"App Password saved ({mask_secret(str(s['smtp_pass']))}) — leave blank to keep."
            )
            tk.Label(sec4, text=pw_ready_txt, font=self.f(8), bg=self.c("card"), fg=self.c("success"), anchor="w").pack(fill="x")
        smtp_host_e = labeled_entry(sec4, "smtp_host", str(s.get("smtp_host", "")))
        smtp_port_e = labeled_entry(sec4, "smtp_port", str(s.get("smtp_port", 587)))
        ssl_var = tk.BooleanVar(value=bool(s.get("smtp_secure", False)))
        tk.Checkbutton(sec4, text=tr(self.lang, "smtp_ssl"), variable=ssl_var, font=self.f(9), bg=self.c("card"), fg=self.c("text"), selectcolor=self.c("card"), anchor="w").pack(fill="x")

        def test_email() -> None:
            eff = self.db.get_settings(uid)
            to_addr = em_to_e.get().strip() or eff.get("email_recipient", "")
            user = smtp_user_e.get().strip() or eff.get("smtp_user", "")
            pw = smtp_pass_e.get().strip() or eff.get("smtp_pass", "")
            host = smtp_host_e.get().strip() or eff.get("smtp_host", "")
            use_ssl_now = bool(ssl_var.get())  # Capture Tkinter variable on main thread
            cur_lang = self.lang
            dlg_title = "ኢሜይል" if cur_lang == "am" else "Email"
            try:
                port = int(smtp_port_e.get().strip() or eff.get("smtp_port", 587))
            except ValueError:
                port = 587
            subj = f"{tr(cur_lang, 'brand')} — {'ሙከራ' if cur_lang == 'am' else 'Test'}"
            body = (
                f"{tr(cur_lang, 'brand')}፡ የኢሜይል ማሳሰቢያዎ በትክክል እየሠራ ነው።"
                if cur_lang == "am"
                else f"{tr(cur_lang, 'brand')}: Email reminders are working."
            )

            def _w() -> None:
                ok, msg = EmailService.send_email(host, port, use_ssl_now, user, pw, user, to_addr, subj, body, lang=cur_lang)
                if ok and user and pw and to_addr:
                    self.db.update_settings(
                        uid,
                        {
                            "email_enabled": True,
                            "email_recipient": to_addr,
                            "smtp_user": user,
                            "smtp_pass": pw,
                            "smtp_host": host,
                            "smtp_port": port,
                            "smtp_secure": use_ssl_now,
                        },
                    )
                log_title = "የኢሜይል ሙከራ" if cur_lang == "am" else "Email Test"
                self.db.add_log(uid, None, log_title, "email", "sent" if ok else "failed", body, None if ok else msg)

                def _done() -> None:
                    if ok:
                        em_var.set(True)
                        messagebox.showinfo(dlg_title, msg)
                    else:
                        messagebox.showerror(dlg_title, msg)

                self._safe_after(0, _done)

            threading.Thread(target=_w, daemon=True).start()

        tk.Button(sec4, text=tr(self.lang, "test_email"), font=self.f(9, "bold"), bg=self.c("accent"), fg="#ffffff", relief="flat", padx=12, pady=5, command=test_email).pack(anchor="w", pady=(6, 0))

        def save_all() -> None:
            try:
                lead = max(0, min(1440, int(lead_e.get().strip() or "5")))
            except ValueError:
                lead = 5
            try:
                spd = max(0.6, min(1.5, float(speed_e.get().strip() or "1.0")))
            except ValueError:
                spd = 1.0
            try:
                port = max(1, min(65535, int(smtp_port_e.get().strip() or "587")))
            except ValueError:
                port = 587

            qs = qs_e.get().strip() or "22:00"
            qe = qe_e.get().strip() or "07:00"
            if not parse_due_datetime("2026-01-01", qs) or not parse_due_datetime("2026-01-01", qe):
                q_err = (
                    "የጸጥታ ሰዓታት HH:MM መሆን አለባቸው (ለምሳሌ 22:00 እና 07:00)።"
                    if self.lang == "am"
                    else "Quiet hours must use HH:MM format (e.g. 22:00 and 07:00)."
                )
                messagebox.showerror(tr(self.lang, "brand_short"), q_err)
                return

            host = smtp_host_e.get().strip()
            if not host and (smtp_user_e.get().strip() or em_to_e.get().strip()):
                det = detect_smtp_server(smtp_user_e.get().strip() or em_to_e.get().strip())
                if det:
                    host, port, ssl_now = det
                    ssl_var.set(ssl_now)

            self.db.update_settings(
                uid,
                {
                    "default_reminder_minutes": lead,
                    "quiet_hours_enabled": quiet_var.get(),
                    "quiet_hours_start": qs,
                    "quiet_hours_end": qe,
                    "voice_enabled": voice_var.get(),
                    "desktop_notifications_enabled": desk_var.get(),
                    "voice_gender": gender_map.get(gender_var.get(), "female"),
                    "voice_rate": spd,
                    "telegram_enabled": tg_var.get(),
                    "telegram_chat_id": tg_chat_e.get().strip(),
                    "telegram_bot_token": tg_tok_e.get().strip(),
                    "email_enabled": em_var.get(),
                    "email_recipient": em_to_e.get().strip(),
                    "smtp_user": smtp_user_e.get().strip(),
                    "smtp_pass": smtp_pass_e.get().strip(),
                    "smtp_host": host,
                    "smtp_port": port,
                    "smtp_secure": ssl_var.get(),
                },
            )
            messagebox.showinfo(tr(self.lang, "brand_short"), tr(self.lang, "settings_saved"))
            self._render_main_shell()

        tk.Button(inner, text=tr(self.lang, "save_settings"), font=self.f(10, "bold"), bg=self.c("accent"), fg="#ffffff", relief="flat", padx=22, pady=9, command=save_all).pack(anchor="e", pady=(4, 18))

    # ------------------------------------------------------------------
    # DEVELOPED BY PAGE
    # ------------------------------------------------------------------

    def _build_developed_by_card(self, parent: tk.Widget) -> tk.Frame:
        card = tk.Frame(
            parent,
            bg=self.c("card"),
            padx=48,
            pady=44,
            highlightthickness=1,
            highlightbackground=self.c("border"),
        )
        tk.Label(
            card,
            text=tr(self.lang, "brand"),
            font=self.f(11, "bold"),
            bg=self.c("card"),
            fg=self.c("muted"),
            wraplength=420,
            justify="center",
        ).pack()
        tk.Frame(card, bg=self.c("border"), height=1, width=260).pack(pady=(18, 26))
        tk.Label(
            card,
            text=tr(self.lang, "developed_by_role"),
            font=self.f(13, "bold"),
            bg=self.c("card"),
            fg=self.c("text"),
        ).pack()
        tk.Label(
            card,
            text=tr(self.lang, "developed_by_name"),
            font=self.f(22, "bold"),
            bg=self.c("card"),
            fg=self.c("accent_text"),
        ).pack(pady=(16, 0))
        return card

    def _open_developed_by_modal(self) -> None:
        win = tk.Toplevel(self.root)
        win.title(tr(self.lang, "nav_developed_by"))
        win.geometry("500x310")
        win.resizable(False, False)
        win.config(bg=self.c("bg"))
        win.transient(self.root)
        win.grab_set()
        card = self._build_developed_by_card(win)
        card.place(relx=0.5, rely=0.5, anchor="center")

    def run(self) -> None:
        self.root.mainloop()


# ==============================================================================
# 9. ENTRY POINT
# ==============================================================================

if __name__ == "__main__":
    app = DailyTaskApp()
    app.run()
