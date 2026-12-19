# Daily Task — የዕለት ተግባር

A modernized full-stack daily task planner and scheduler with Amharic (`አማርኛ`) and English support, voice alerts, browser notifications, Telegram Bot API delivery, SMTP email reminders, an auto-saving notepad, and persistent SQLite storage.

## Architecture

- **Backend (`server.ts`, `server/`)**:
  - `server/db.ts` — Real SQLite database (`sql.js`) stored on disk at `database/daily_task.db` with parameterized queries and atomic writes.
  - `server/services/scheduler.ts` — Background reminder scheduler (runs every 15s), handles lead times, snoozing, quiet hours, recurrence (`daily`, `weekdays`, `weekly`, `monthly`), and live SSE alert broadcasts (`/api/events`).
  - `server/services/telegramService.ts` — Real Telegram Bot API client (`sendMessage`) with input validation and secret redaction.
  - `server/services/emailService.ts` — Real SMTP email client (`nodemailer`) with TLS enforcement and public-host validation.
- **Frontend (`src/`)**:
  - `src/components/DashboardView.tsx` — Today's agenda, completion metrics, quick add, upcoming queue, categories, and recent delivery feed.
  - `src/components/TasksView.tsx` — Full CRUD task list with search, status/category/priority filters, snooze, voice read-out, instant alert trigger, and CSV export.
  - `src/components/NotepadView.tsx` — Split-pane note editor with task linking, pinning, debounced auto-save, read aloud, and `.txt` export.
  - `src/components/AlertsView.tsx` — Notification delivery history with channel filtering and live test controls.
  - `src/components/SettingsView.tsx` — Language (`en`/`am`), Light/Dark mode, quiet hours, voice & chime controls, Telegram Bot & Email SMTP configuration with live test buttons, and JSON backup import/export.
  - `src/services/voiceService.ts` — Web Audio synthesized chimes, Web Speech API TTS (auto-selects `am-ET` voices when available), and Browser Notifications.
  - `src/i18n.ts` — Complete bilingual English & Amharic dictionary rendered with `Noto Sans Ethiopic`.

## Setup

```bash
npm install
npm run dev
```

For production:

```bash
npm run build
npm start
```

Optional environment defaults can be added in `.env` (see `.env.example`), or configured directly in **Settings** inside the app.

## Real Platform Notes

- **Amharic Voice Alerts (TTS)**: Browser speech synthesis uses voices installed on the user's device. Android Chrome usually includes an `am-ET` voice; desktop Windows/Linux browsers may fall back silently if no Ethiopic TTS pack is installed. Built-in Web Audio alert chimes always play regardless of installed voices.
- **Email SMTP**: Use a provider App Password (for Gmail, `smtp.gmail.com`, port `587`, with a 16-character Google App Password).
- **Telegram Bot**: Create a bot with `@BotFather`, start a chat with the bot, and configure the Bot Token and numeric Chat ID under **Settings**.
- **Scheduler**: Automated reminders run while the Node.js server process is active.
