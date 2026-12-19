# DailyTask Pro — Automated Daily Task Reminder System (Python / Kivy)

A pure-Python, cross-platform (Windows PC & Android APK) daily task reminder system with Amharic (`አማርኛ`) and English support, voice alerts, native notifications, Telegram Bot integration, SMTP Email reminders, auto-saving notepad, calendar view, and SQLite3 storage.

## 1. Folder Structure

```
daily_task/
├── main.py              # Responsive Kivy GUI (PC Sidebar / Mobile Bottom Nav), Calendar, Task Modal
├── dashboard.py         # Modern KPI cards, Daily & Weekly Reports, Task Cards
├── notepad.py           # Auto-saving Daily Notepad (Amharic/English, Search, Pin)
├── settings.py          # Profile, Language, Dark/Light Theme, TTS Test, Telegram & Email Config
├── database.py          # SQLite3 (8 tables) + encrypted secret storage + duplicate prevention
├── task_manager.py      # CRUD, priority, recurrence (daily/weekly/monthly), filters, analytics
├── voice_alert.py       # Amharic & English TTS + auto-generated WAV alert chime
├── notification.py      # Cross-platform Plyer native notifications
├── telegram_service.py  # python-telegram-bot client + Chat ID finder + Test button
├── email_service.py     # smtplib + TLS email client (no hardcoded passwords)
├── scheduler.py         # APScheduler background engine with unique dispatch_key dedup
├── modules/
│   ├── theme.py         # Dark/Light palettes & automatic Amharic Unicode font registration
│   ├── i18n.py          # Amharic & English string dictionary
│   └── security.py      # Env vars -> OS Keyring -> Fernet-encrypted SQLite storage
├── assets/
│   ├── fonts/           # Place NotoSansEthiopic-Regular.ttf here
│   └── sounds/          # alert_chime.wav is auto-generated on first run
├── database/            # dailytask_pro.db created automatically at runtime
├── tests/               # Unit & integration test suite (unittest / pytest)
├── requirements.txt
├── buildozer.spec
└── README.md
```

## 2. Amharic TTS Engine Choice (Honest Verification)

| Engine | Amharic Support | Offline / Online | Platform |
| :--- | :--- | :--- | :--- |
| **`edge-tts`** (`am-ET-MekdesNeural`, `am-ET-AmehaNeural`) | **Yes — clear natural Amharic** | **Online** (internet required) | Windows, Linux, Android |
| **Android Native `TextToSpeech`** (`pyjnius`, `am-ET`) | **Yes** (if Amharic pack installed) | **Offline & Online** | Android APK |
| **`pyttsx3` / Windows SAPI5** | **No** (English only by default) | **Offline** | Windows / Linux |

Built-in alert chimes (`assets/sounds/alert_chime.wav`) are synthesized using Python's standard library and always work **offline**.

## 3. Windows PC Setup & Testing

```powershell
cd daily_task
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt

# Optional: download NotoSansEthiopic-Regular.ttf into assets/fonts/
# (On Windows, nyala.ttf / ebrima.ttf are also auto-detected as fallback.)

# Run unit & integration tests
python -m unittest discover -s tests -v

# Launch the app
python main.py
```

### Environment Variables (Optional — No Hardcoded Secrets)
Instead of entering credentials in the UI, you can set:
```env
TELEGRAM_BOT_TOKEN=your_bot_token_from_botfather
TELEGRAM_CHAT_ID=your_numeric_chat_id
SMTP_PASSWORD=your_16_char_gmail_app_password
DAILYTASK_MASTER_KEY=optional_custom_encryption_passphrase
```

## 4. Telegram Chat ID vs Username
Telegram's Bot API **does not** allow initiating private messages using only a `@username`.
1. Open Telegram, search for `@BotFather`, and create a bot to get your **Bot Token**.
2. Open your new bot's chat and send `Hi`.
3. In DailyTask Pro **Settings**, paste your Bot Token and click **Find Chat ID from Bot**.
4. Click **Test Telegram Connection** and then **Save Settings**.

## 5. Android APK Build (Buildozer on Linux / WSL2)

> Note: Buildozer builds Android APKs on **Linux or Windows WSL2 (Ubuntu)**, not directly on native Windows CMD.

```bash
# Inside Ubuntu / WSL2
sudo apt update && sudo apt install -y \
  git zip unzip openjdk-17-jdk python3-pip autoconf libtool pkg-config \
  zlib1g-dev libncurses5-dev libncursesw5-dev libtinfo5 cmake libffi-dev libssl-dev

pip install buildozer cython

cd daily_task
# Make sure assets/fonts/NotoSansEthiopic-Regular.ttf is present before building!
buildozer -v android debug
```
The compiled `.apk` will be saved inside `daily_task/bin/`.

## 6. Real Platform Limitations (Windows PC vs Android)

- **Background Scheduling**: On Windows PC, APScheduler runs while the app window is open (minimize to keep active). On Android, modern OS battery optimization (Doze mode) may pause Python background threads when the app is swiped away — for 24/7 reliable alarm wake-up on Android even when closed, disable battery optimization for DailyTask Pro or wrap `scheduler.py` in a Python-for-Android Foreground Service.
- **Amharic Speech Offline**: Works offline on Android once the user downloads the Amharic voice pack in *Settings -> Accessibility -> Text-to-speech*. On Windows PC, natural Amharic speech uses `edge-tts` and requires an internet connection.
- **Email SMTP**: Gmail rejects standard account passwords — generate a 16-character **Google App Password** (requires 2-Step Verification).
