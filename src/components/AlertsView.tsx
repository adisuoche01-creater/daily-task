import { useMemo, useState } from 'react';
import { Bell, Music, Square, Trash2, Volume2 } from 'lucide-react';
import { channelLabels, t } from '../i18n';
import type { LanguageCode, NotificationChannel, NotificationLogRecord } from '../types';

interface AlertsViewProps {
  lang: LanguageCode;
  logs: NotificationLogRecord[];
  permission: NotificationPermission | 'unsupported';
  isSpeaking: boolean;
  onRequestPermission: () => Promise<void>;
  onTestVoice: () => Promise<void>;
  onStopSpeech: () => void;
  onTestChime: () => void;
  onTestBrowser: () => Promise<void>;
  onClearLogs: () => Promise<void>;
}

export function AlertsView({
  lang,
  logs,
  permission,
  isSpeaking,
  onRequestPermission,
  onTestVoice,
  onStopSpeech,
  onTestChime,
  onTestBrowser,
  onClearLogs,
}: AlertsViewProps) {
  const [channelFilter, setChannelFilter] = useState<'all' | NotificationChannel>('all');

  const filtered = useMemo(
    () => (channelFilter === 'all' ? logs : logs.filter((l) => l.channel === channelFilter)),
    [logs, channelFilter]
  );

  const channels: Array<'all' | NotificationChannel> = ['all', 'browser', 'voice', 'telegram', 'email'];

  return (
    <div className="space-y-6">
      {/* Quick Test Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t(lang, 'testControlsTitle')}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {permission === 'granted'
                ? t(lang, 'permissionGranted')
                : permission === 'denied'
                  ? t(lang, 'permissionDenied')
                  : t(lang, 'permissionDefault')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {permission !== 'granted' && permission !== 'unsupported' && (
              <button
                type="button"
                onClick={() => void onRequestPermission()}
                className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border border-teal-700 px-3.5 py-2 text-xs font-medium text-teal-800 hover:bg-teal-50 dark:border-teal-500 dark:text-teal-300 dark:hover:bg-teal-950/40"
              >
                <Bell className="h-3.5 w-3.5" />
                {t(lang, 'requestPermission')}
              </button>
            )}
            <button
              type="button"
              onClick={onTestChime}
              className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Music className="h-3.5 w-3.5" />
              {t(lang, 'testChime')}
            </button>
            {isSpeaking ? (
              <button
                type="button"
                onClick={onStopSpeech}
                className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-700"
              >
                <Square className="h-3.5 w-3.5" />
                {t(lang, 'stopSpeaking')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void onTestVoice()}
                className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {t(lang, 'testVoice')}
              </button>
            )}
            <button
              type="button"
              onClick={() => void onTestBrowser()}
              className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <Bell className="h-3.5 w-3.5" />
              {t(lang, 'testBrowser')}
            </button>
          </div>
        </div>
      </section>

      {/* Filters & Clear */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800/80">
          {channels.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setChannelFilter(ch)}
              className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                channelFilter === ch
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {ch === 'all' ? t(lang, 'filterAllChannels') : channelLabels[lang][ch]}
            </button>
          ))}
        </div>

        {logs.length > 0 && (
          <button
            type="button"
            onClick={() => void onClearLogs()}
            className="inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-red-700 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t(lang, 'clearHistory')}
          </button>
        )}
      </div>

      {/* History Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {filtered.length === 0 ? (
          <p className="px-6 py-14 text-center text-sm text-slate-500 dark:text-slate-400">
            {t(lang, 'noAlertsYet')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                  <th className="whitespace-nowrap px-5 py-3">{t(lang, 'colLogTime')}</th>
                  <th className="px-4 py-3">{t(lang, 'colLogEvent')}</th>
                  <th className="whitespace-nowrap px-4 py-3">{t(lang, 'colLogChannel')}</th>
                  <th className="whitespace-nowrap px-4 py-3">{t(lang, 'colLogStatus')}</th>
                  <th className="px-5 py-3">{t(lang, 'colLogDetails')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filtered.map((entry) => (
                  <tr
                    key={entry.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {new Date(entry.createdAt).toLocaleString(lang === 'am' ? 'am-ET' : [], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                      {entry.taskTitle}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {channelLabels[lang][entry.channel] ?? entry.channel}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-medium">
                      <span
                        className={
                          entry.status === 'sent'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : entry.status === 'failed'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-amber-700 dark:text-amber-400'
                        }
                      >
                        {entry.status === 'sent'
                          ? t(lang, 'statusSent')
                          : entry.status === 'failed'
                            ? t(lang, 'statusFailed')
                            : entry.status === 'skipped'
                              ? t(lang, 'statusSkipped')
                              : t(lang, 'statusQueued')}
                      </span>
                    </td>
                    <td className="max-w-md px-5 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {entry.errorDetail ? (
                        <span className="text-red-700 dark:text-red-400">{entry.errorDetail}</span>
                      ) : (
                        entry.message
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
