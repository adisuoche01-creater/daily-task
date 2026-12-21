import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Mail,
  Send,
  Volume2,
} from 'lucide-react';
import { t } from '../i18n';
import { api } from '../services/api';
import { playChime, speakText } from '../services/voiceService';
import type { AppSettings, ChimeType, LanguageCode, ThemeMode } from '../types';

interface SettingsViewProps {
  settings: AppSettings;
  onSave: (
    patch: Partial<AppSettings> & {
      telegramBotToken?: string;
      clearTelegramBotToken?: boolean;
      smtpPass?: string;
      clearSmtpPass?: boolean;
    }
  ) => Promise<AppSettings>;
  onRefreshAll: () => Promise<void>;
  onNotifyToast: (message: string, kind?: 'ok' | 'err') => void;
}

function detectMailHost(email: string): { host: string; port: number; secure: boolean } | null {
  const domain = email.trim().toLowerCase().split('@')[1] ?? '';
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    return { host: 'smtp.gmail.com', port: 587, secure: false };
  }
  if (
    domain === 'outlook.com' ||
    domain === 'hotmail.com' ||
    domain === 'live.com' ||
    domain === 'office365.com'
  ) {
    return { host: 'smtp.office365.com', port: 587, secure: false };
  }
  if (domain === 'yahoo.com' || domain === 'ymail.com') {
    return { host: 'smtp.mail.yahoo.com', port: 465, secure: true };
  }
  if (domain === 'icloud.com' || domain === 'me.com' || domain === 'mac.com') {
    return { host: 'smtp.mail.me.com', port: 587, secure: false };
  }
  return null;
}

export function SettingsView({
  settings,
  onSave,
  onRefreshAll,
  onNotifyToast,
}: SettingsViewProps) {
  const lang: LanguageCode = settings.language;

  const [language, setLanguage] = useState<LanguageCode>(settings.language);
  const [theme, setTheme] = useState<ThemeMode>(settings.theme);
  const [defaultReminderMinutes, setDefaultReminderMinutes] = useState(
    settings.defaultReminderMinutes
  );
  const [quietHoursEnabled, setQuietHoursEnabled] = useState(settings.quietHoursEnabled);
  const [quietHoursStart, setQuietHoursStart] = useState(settings.quietHoursStart);
  const [quietHoursEnd, setQuietHoursEnd] = useState(settings.quietHoursEnd);

  const [voiceEnabled, setVoiceEnabled] = useState(settings.voiceEnabled);
  const [voiceGender, setVoiceGender] = useState<'female' | 'male'>(settings.voiceGender ?? 'female');
  const [voiceRate, setVoiceRate] = useState(settings.voiceRate);
  const [voiceVolume, setVoiceVolume] = useState(settings.voiceVolume);
  const [chimeType, setChimeType] = useState<ChimeType>(settings.chimeType);
  const [testPhrase, setTestPhrase] = useState(
    lang === 'am'
      ? 'ሰላም፣ የምሳ ሰዓት ደርሷል። እባክዎ ምሳ ይብሉ።'
      : "It's lunchtime. Please take your lunch."
  );

  const [telegramEnabled, setTelegramEnabled] = useState(settings.telegramEnabled);
  const [telegramBotToken, setTelegramBotToken] = useState('');
  const [telegramChatId, setTelegramChatId] = useState(settings.telegramChatId);

  const [emailEnabled, setEmailEnabled] = useState(settings.emailEnabled);
  const [emailRecipient, setEmailRecipient] = useState(settings.emailRecipient);
  const [smtpHost, setSmtpHost] = useState(settings.smtpHost);
  const [smtpPort, setSmtpPort] = useState(settings.smtpPort);
  const [smtpSecure, setSmtpSecure] = useState(settings.smtpSecure);
  const [smtpUser, setSmtpUser] = useState(settings.smtpUser);
  const [smtpPass, setSmtpPass] = useState('');
  const [smtpFrom, setSmtpFrom] = useState(settings.smtpFrom);

  const [saving, setSaving] = useState(false);
  const [testingTg, setTestingTg] = useState(false);
  const [findingChat, setFindingChat] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [tgFeedback, setTgFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [emailFeedback, setEmailFeedback] = useState<{ ok: boolean; text: string } | null>(null);


  useEffect(() => {
    setLanguage(settings.language);
    setTheme(settings.theme);
    setDefaultReminderMinutes(settings.defaultReminderMinutes);
    setQuietHoursEnabled(settings.quietHoursEnabled);
    setQuietHoursStart(settings.quietHoursStart);
    setQuietHoursEnd(settings.quietHoursEnd);
    setVoiceEnabled(settings.voiceEnabled);
    setVoiceGender(settings.voiceGender ?? 'female');
    setVoiceRate(settings.voiceRate);
    setVoiceVolume(settings.voiceVolume);
    setChimeType(settings.chimeType);
    setTelegramEnabled(settings.telegramEnabled);
    setTelegramChatId(settings.telegramChatId);
    setEmailEnabled(settings.emailEnabled);
    setEmailRecipient(settings.emailRecipient);
    setSmtpHost(settings.smtpHost);
    setSmtpPort(settings.smtpPort);
    setSmtpSecure(settings.smtpSecure);
    setSmtpUser(settings.smtpUser);
    setSmtpFrom(settings.smtpFrom);
  }, [settings]);

  const tgServerReady = Boolean(
    settings.sharedTelegramAvailable || settings.telegramBotTokenConfigured || telegramBotToken.trim()
  );
  const emailServerReady = Boolean(
    settings.sharedEmailAvailable || settings.smtpPassConfigured || smtpPass.trim()
  );

  function resolveMailConfig() {
    const sender = smtpUser.trim() || emailRecipient.trim();
    const inferred = !smtpHost.trim() && sender ? detectMailHost(sender) : null;
    return {
      host: smtpHost.trim() || inferred?.host || '',
      port: inferred ? inferred.port : smtpPort,
      secure: inferred ? inferred.secure : smtpSecure,
      user: sender,
      from: smtpFrom.trim() || sender,
      to: emailRecipient.trim() || sender,
    };
  }

  async function handleSaveAll() {
    setSaving(true);
    try {
      const mail = resolveMailConfig();
      await onSave({
        language,
        theme,
        defaultReminderMinutes,
        quietHoursEnabled,
        quietHoursStart,
        quietHoursEnd,
        voiceEnabled,
        voiceGender,
        voiceRate,
        voiceVolume,
        chimeType,
        telegramEnabled,
        telegramChatId: telegramChatId.trim(),
        ...(telegramBotToken.trim() ? { telegramBotToken: telegramBotToken.trim() } : {}),
        emailEnabled,
        emailRecipient: emailRecipient.trim(),
        ...(settings.sharedEmailAvailable
          ? {}
          : {
              smtpHost: mail.host,
              smtpPort: mail.port,
              smtpSecure: mail.secure,
              smtpUser: smtpUser.trim(),
              smtpFrom: smtpFrom.trim() || smtpUser.trim(),
            }),
        ...(smtpPass.trim() ? { smtpPass: smtpPass.trim() } : {}),
      });
      setTelegramBotToken('');
      setSmtpPass('');
      onNotifyToast(t(language, 'settingsSaved'), 'ok');
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : t(language, 'toastSaveFailed'), 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleTestTelegram() {
    setTestingTg(true);
    setTgFeedback(null);
    try {
      const res = await api.testTelegram({
        botToken: telegramBotToken.trim() || undefined,
        chatId: telegramChatId.trim() || undefined,
      });
      if (res.ok) {
        setTelegramEnabled(true);
        await onSave({
          telegramEnabled: true,
          telegramChatId: telegramChatId.trim() || settings.telegramChatId,
          ...(telegramBotToken.trim() ? { telegramBotToken: telegramBotToken.trim() } : {}),
        });
        setTelegramBotToken('');
        setTgFeedback({
          ok: true,
          text:
            lang === 'am'
              ? `${res.message} — ቴሌግራም በራስ-ሰር በርቶ ተቀምጧል!`
              : `${res.message} — Telegram enabled and saved automatically!`,
        });
      } else {
        setTgFeedback({ ok: false, text: res.message });
      }
      await onRefreshAll();
    } catch (err) {
      setTgFeedback({
        ok: false,
        text: err instanceof Error ? err.message : t(language, 'toastSaveFailed'),
      });
      await onRefreshAll();
    } finally {
      setTestingTg(false);
    }
  }

  async function handleFindChatId() {
    setFindingChat(true);
    setTgFeedback(null);
    try {
      const res = await api.findTelegramChatIds(telegramBotToken.trim() || undefined);
      if (res.ok && res.chats.length > 0) {
        setTelegramChatId(res.chats[0].chatId);
        setTgFeedback({ ok: true, text: `${res.chats[0].label}` });
      } else {
        setTgFeedback({ ok: false, text: res.message });
      }
    } catch (err) {
      setTgFeedback({
        ok: false,
        text: err instanceof Error ? err.message : t(language, 'toastChatIdFailed'),
      });
    } finally {
      setFindingChat(false);
    }
  }

  async function handleTestEmail() {
    setTestingEmail(true);
    setEmailFeedback(null);
    try {
      const mail = resolveMailConfig();
      const res = await api.testEmail({
        smtpHost: settings.sharedEmailAvailable ? undefined : mail.host || undefined,
        smtpPort: settings.sharedEmailAvailable ? undefined : mail.port,
        smtpSecure: settings.sharedEmailAvailable ? undefined : mail.secure,
        smtpUser: settings.sharedEmailAvailable ? undefined : smtpUser.trim() || undefined,
        smtpPass: smtpPass.trim() || undefined,
        smtpFrom: settings.sharedEmailAvailable ? undefined : mail.from || undefined,
        emailRecipient: emailRecipient.trim() || undefined,
      });
      setEmailFeedback({ ok: res.ok, text: res.message });
      await onRefreshAll();
    } catch (err) {
      setEmailFeedback({
        ok: false,
        text: err instanceof Error ? err.message : t(language, 'toastSaveFailed'),
      });
      await onRefreshAll();
    } finally {
      setTestingEmail(false);
    }
  }

  return (
    <div className="space-y-6 pb-8">
      {/* 1. Language & Appearance */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {t(lang, 'sectionGeneral')}
        </h2>

        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t(lang, 'fieldLanguage')}
            </label>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setLanguage('en');
                  setTestPhrase("It's lunchtime. Please take your lunch.");
                }}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium ${
                  language === 'en'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => {
                  setLanguage('am');
                  setTestPhrase('ሰላም፣ የምሳ ሰዓት ደርሷል። እባክዎ ምሳ ይብሉ።');
                }}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium ${
                  language === 'am'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                አማርኛ
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t(lang, 'fieldTheme')}
            </label>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium ${
                  theme === 'light'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t(lang, 'lightMode')}
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium ${
                  theme === 'dark'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t(lang, 'darkMode')}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="default-lead"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              {t(lang, 'fieldDefaultLead')}
            </label>
            <select
              id="default-lead"
              value={defaultReminderMinutes}
              onChange={(e) => setDefaultReminderMinutes(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value={0}>{t(lang, 'atTime')}</option>
              <option value={5}>5 {t(lang, 'minutesBefore')}</option>
              <option value={10}>10 {t(lang, 'minutesBefore')}</option>
              <option value={15}>15 {t(lang, 'minutesBefore')}</option>
              <option value={30}>30 {t(lang, 'minutesBefore')}</option>
            </select>
          </div>
        </div>

        <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={quietHoursEnabled}
                onChange={(e) => setQuietHoursEnabled(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 accent-teal-700 dark:accent-teal-500"
              />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {t(lang, 'fieldQuietHours')}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t(lang, 'quietHoursDesc')}
                </p>
              </div>
            </label>

            <div className="flex items-center gap-3">
              <input
                type="time"
                aria-label={t(lang, 'startTime')}
                value={quietHoursStart}
                onChange={(e) => setQuietHoursStart(e.target.value)}
                disabled={!quietHoursEnabled}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <span className="text-xs text-slate-400">–</span>
              <input
                type="time"
                aria-label={t(lang, 'endTime')}
                value={quietHoursEnd}
                onChange={(e) => setQuietHoursEnd(e.target.value)}
                disabled={!quietHoursEnabled}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Voice & Alert Sound */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t(lang, 'sectionVoice')}
          </h2>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={voiceEnabled}
              onChange={(e) => setVoiceEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-teal-700 dark:accent-teal-500"
            />
            {t(lang, 'enableVoiceAlerts')}
          </label>
        </div>

        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          {language === 'am'
            ? 'አማርኛ ሲመርጡ በአማርኛ፣ እንግሊዝኛ ሲመርጡ በእንግሊዝኛ በጥራት ያወራል።'
            : 'Speaks clearly in Amharic when Amharic is selected, and English when English is selected.'}
        </p>

        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="voice-gender"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              {t(lang, 'fieldVoiceGender')}
            </label>
            <select
              id="voice-gender"
              value={voiceGender}
              onChange={(e) => setVoiceGender(e.target.value as 'female' | 'male')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="female">{t(lang, 'voiceFemale')}</option>
              <option value="male">{t(lang, 'voiceMale')}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="chime-select"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              {t(lang, 'fieldChime')}
            </label>
            <select
              id="chime-select"
              value={chimeType}
              onChange={(e) => setChimeType(e.target.value as ChimeType)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="bell">{t(lang, 'chimeBell')}</option>
              <option value="chime">{t(lang, 'chimeChime')}</option>
              <option value="pulse">{t(lang, 'chimePulse')}</option>
              <option value="none">{t(lang, 'chimeNone')}</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 flex items-center justify-between text-sm font-medium text-slate-700 dark:text-slate-300">
              <span>{t(lang, 'fieldVoiceRate')}</span>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {voiceRate.toFixed(1)}x
              </span>
            </label>
            <input
              type="range"
              min={0.6}
              max={1.6}
              step={0.1}
              value={voiceRate}
              onChange={(e) => setVoiceRate(Number(e.target.value))}
              className="w-full accent-teal-700 dark:accent-teal-500"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center justify-between text-sm font-medium text-slate-700 dark:text-slate-300">
              <span>{t(lang, 'fieldVoiceVolume')}</span>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {Math.round(voiceVolume * 100)}%
              </span>
            </label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={voiceVolume}
              onChange={(e) => setVoiceVolume(Number(e.target.value))}
              className="w-full accent-teal-700 dark:accent-teal-500"
            />
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t(lang, 'testPhraseLabel')}
            </label>
            <input
              type="text"
              value={testPhrase}
              onChange={(e) => setTestPhrase(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              playChime(chimeType, voiceVolume);
              speakText(testPhrase, {
                gender: voiceGender,
                rate: voiceRate,
                volume: voiceVolume,
                lang: language,
              });
            }}
            className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Volume2 className="h-4 w-4" />
            {t(lang, 'testVoice')}
          </button>
        </div>
      </section>

      {/* 3. Email Reminders (Dead-simple user-first setup) */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
            <Mail className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            {t(lang, 'sectionEmail')}
          </h2>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={emailEnabled}
              onChange={(e) => setEmailEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-teal-700 dark:accent-teal-500"
            />
            {t(lang, 'enableEmail')}
          </label>
        </div>

        {emailServerReady && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>
              {lang === 'am'
                ? 'ዝግጁ ነው — ኢሜይል አድራሻዎን ብቻ ያስገቡና ያስቀምጡ።'
                : 'Ready to send — just enter your email address below and save.'}
            </span>
          </p>
        )}

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t(lang, 'emailRecipient')}
            </label>
            <input
              type="email"
              value={emailRecipient}
              onChange={(e) => {
                const val = e.target.value;
                setEmailRecipient(val);
                if (!smtpUser && val.includes('@')) {
                  const found = detectMailHost(val);
                  if (found && !smtpHost) {
                    setSmtpHost(found.host);
                    setSmtpPort(found.port);
                    setSmtpSecure(found.secure);
                  }
                }
              }}
              placeholder="name@gmail.com"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <button
            type="button"
            disabled={testingEmail}
            onClick={() => void handleTestEmail()}
            className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Mail className="h-4 w-4" />
            {testingEmail ? '...' : t(lang, 'testEmail')}
          </button>
        </div>

        {emailFeedback && (
          <p
            className={`mt-2 text-xs font-medium ${
              emailFeedback.ok
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-700 dark:text-red-400'
            }`}
          >
            {emailFeedback.text}
          </p>
        )}

        {/* Only expand automatically when no mail sender is configured yet */}
        {!settings.sharedEmailAvailable && (
          <details open={!settings.smtpPassConfigured} className="group mt-4 border-t border-slate-200 pt-4 dark:border-slate-800">
            <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200">
              <span>
                {lang === 'am'
                  ? 'የኢሜይል መላኪያ ማስተካከያ (Gmail App Password)'
                  : 'Mail Sender Setup (Gmail App Password)'}
              </span>
              <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
            </summary>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {t(lang, 'emailHelp')}
            </p>
            <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
              {lang === 'am' ? (
                <>
                  <strong>Gmail፡</strong> መደበኛ የይለፍ ቃል አይሰራም። <strong>2-Step Verification</strong> ያብሩ፣ ከዚያ{' '}
                  <a
                    href="https://myaccount.google.com/apppasswords"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold underline"
                  >
                    myaccount.google.com/apppasswords
                  </a>{' '}
                  ላይ 16-ፊደል <strong>App Password</strong> ፈጥረው እዚህ ያስገቡ (ክፍተት በራሱ ይወገዳል)።
                </>
              ) : (
                <>
                  <strong>Gmail:</strong> Do not use your normal Gmail password. Turn on <strong>2-Step Verification</strong>, generate a 16-character <strong>App Password</strong> at{' '}
                  <a
                    href="https://myaccount.google.com/apppasswords"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold underline"
                  >
                    myaccount.google.com/apppasswords
                  </a>
                  , and paste it below (spaces are stripped automatically).
                </>
              )}
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t(lang, 'smtpUser')}
                </label>
                <input
                  type="email"
                  value={smtpUser}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSmtpUser(val);
                    const found = detectMailHost(val);
                    if (found) {
                      setSmtpHost(found.host);
                      setSmtpPort(found.port);
                      setSmtpSecure(found.secure);
                    }
                  }}
                  placeholder="yourname@gmail.com"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t(lang, 'smtpPass')}
                </label>
                <input
                  type="password"
                  autoComplete="off"
                  value={smtpPass}
                  onChange={(e) => setSmtpPass(e.target.value)}
                  placeholder={
                    settings.smtpPassConfigured ? t(lang, 'leaveBlankPass') : 'xxxx xxxx xxxx xxxx'
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                {settings.smtpPassConfigured && (
                  <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                    <span>{t(lang, 'tokenSavedHint')}</span>
                    <button
                      type="button"
                      onClick={() => void onSave({ clearSmtpPass: true })}
                      className="text-red-700 hover:underline dark:text-red-400"
                    >
                      {t(lang, 'clearPass')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </details>
        )}
      </section>

      {/* 4. Telegram Reminders (Dead-simple user-first setup) */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
            <Send className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            {t(lang, 'sectionTelegram')}
          </h2>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={telegramEnabled}
              onChange={(e) => setTelegramEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-teal-700 dark:accent-teal-500"
            />
            {t(lang, 'enableTelegram')}
          </label>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t(lang, 'telegramChatId')}
            </label>
            <input
              type="text"
              value={telegramChatId}
              onChange={(e) => setTelegramChatId(e.target.value)}
              placeholder={lang === 'am' ? 'ለምሳሌ 987654321' : 'e.g. 987654321'}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={findingChat}
              onClick={() => void handleFindChatId()}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {findingChat ? '...' : t(lang, 'findChatId')}
            </button>
            <button
              type="button"
              disabled={testingTg}
              onClick={() => void handleTestTelegram()}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Send className="h-4 w-4" />
              {testingTg ? '...' : t(lang, 'testTelegram')}
            </button>
          </div>
        </div>

        {tgFeedback && (
          <p
            className={`mt-2 text-xs font-medium ${
              tgFeedback.ok
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-700 dark:text-red-400'
            }`}
          >
            {tgFeedback.text}
          </p>
        )}

        {!settings.sharedTelegramAvailable && (
          <details
            open={!settings.telegramBotTokenConfigured}
            className="group mt-4 border-t border-slate-200 pt-4 dark:border-slate-800"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200">
              <span>
                {lang === 'am'
                  ? 'የራስዎ Telegram Bot ማገናኛ'
                  : 'Connect Your Telegram Bot'}
              </span>
              <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-3 max-w-md">
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t(lang, 'telegramBotToken')}
              </label>
              <input
                type="password"
                autoComplete="off"
                value={telegramBotToken}
                onChange={(e) => setTelegramBotToken(e.target.value)}
                placeholder={
                  settings.telegramBotTokenConfigured
                    ? `${settings.telegramBotTokenMask} — ${t(lang, 'leaveBlankToKeep')}`
                    : '123456789:ABCdef...'
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {settings.telegramBotTokenConfigured && (
                <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                  <span>{t(lang, 'tokenSavedHint')}</span>
                  <button
                    type="button"
                    onClick={() => void onSave({ clearTelegramBotToken: true })}
                    className="text-red-700 hover:underline dark:text-red-400"
                  >
                    {t(lang, 'clearToken')}
                  </button>
                </div>
              )}
            </div>
          </details>
        )}
      </section>

      {/* Primary Save Button */}
      <div className="flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSaveAll()}
          className="rounded-lg bg-teal-700 px-6 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-500"
        >
          {saving ? t(lang, 'saving') : t(lang, 'saveSettings')}
        </button>
      </div>
    </div>
  );
}
