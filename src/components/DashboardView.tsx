import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  Mail,
  Plus,
  Repeat,
  Send,
  Volume2,
} from 'lucide-react';
import {
  categoryLabels,
  channelLabels,
  priorityLabels,
  priorityShortLabels,
  recurrenceLabels,
  t,
} from '../i18n';
import { getNextDueTask, toLocalDateStr } from '../services/offlineStore';
import type { AppView, DashboardSummary, LanguageCode, Recurrence, TaskRecord } from '../types';

export interface QuickAddPayload {
  title: string;
  dueDate: string;
  dueTime: string;
  recurrence: Recurrence;
  voiceEnabled: boolean;
  notifyTelegram: boolean;
  notifyEmail: boolean;
}

interface DashboardViewProps {
  lang: LanguageCode;
  summary: DashboardSummary | null;
  tasks: TaskRecord[];
  loading: boolean;
  defaultTelegram: boolean;
  defaultEmail: boolean;
  onQuickAdd: (payload: QuickAddPayload) => Promise<void>;
  onNewTask: () => void;
  onToggleComplete: (id: number) => Promise<void>;
  onSpeakTask: (task: TaskRecord) => void;
  onEditTask: (task: TaskRecord) => void;
  onNavigate: (view: AppView) => void;
}

const WEEKDAY_AM: Record<string, string> = {
  Mon: 'ሰኞ',
  Tue: 'ማክ',
  Wed: 'ረቡ',
  Thu: 'ሐሙ',
  Fri: 'ዓር',
  Sat: 'ቅዳ',
  Sun: 'እሁ',
};

const WEEKDAYS_AM_FULL = ['እሁድ', 'ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ'];
const MONTHS_AM = [
  'ጃንዋሪ',
  'ፌብሩዋሪ',
  'ማርች',
  'ኤፕሪል',
  'ሜይ',
  'ጁን',
  'ጁላይ',
  'ኦገስት',
  'ሴፕቴምበር',
  'ኦክቶበር',
  'ኖቬምበር',
  'ዲሴምበር',
];

function formatLiveDate(date: Date, lang: LanguageCode): string {
  if (lang === 'am') {
    return `${WEEKDAYS_AM_FULL[date.getDay()]}፣ ${MONTHS_AM[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
  }
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function defaultQuickTime(): string {
  const d = new Date(Date.now() + 30 * 60_000);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatCountdown(lang: LanguageCode, diffMs: number): string {
  if (diffMs <= 30_000) return t(lang, 'dueNow');
  const totalMin = Math.ceil(diffMs / 60_000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (lang === 'am') {
    if (days > 0) return `በ${days} ቀን ${hours} ሰዓት ውስጥ`;
    if (hours > 0) return `በ${hours} ሰዓት ${mins} ደቂቃ ውስጥ`;
    return `በ${mins} ደቂቃ ውስጥ`;
  }
  if (days > 0) return `${t(lang, 'inLabel')} ${days}d ${hours}h`;
  if (hours > 0) return `${t(lang, 'inLabel')} ${hours}h ${mins}m`;
  return `${t(lang, 'inLabel')} ${mins}m`;
}

export function DashboardView({
  lang,
  summary,
  tasks,
  loading,
  defaultTelegram,
  defaultEmail,
  onQuickAdd,
  onNewTask,
  onToggleComplete,
  onSpeakTask,
  onEditTask,
  onNavigate,
}: DashboardViewProps) {
  const [quickTitle, setQuickTitle] = useState('');
  const [quickDate, setQuickDate] = useState(() => toLocalDateStr(new Date()));
  const [quickTime, setQuickTime] = useState(() => defaultQuickTime());
  const [quickRecurrence, setQuickRecurrence] = useState<Recurrence>('daily');
  const [quickVoice, setQuickVoice] = useState(true);
  const [quickTelegram, setQuickTelegram] = useState(defaultTelegram);
  const [quickEmail, setQuickEmail] = useState(defaultEmail);
  const [adding, setAdding] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    setQuickTelegram(defaultTelegram);
  }, [defaultTelegram]);

  useEffect(() => {
    setQuickEmail(defaultEmail);
  }, [defaultEmail]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1_000);
    return () => window.clearInterval(id);
  }, []);

  async function handleQuickSubmit(e: FormEvent) {
    e.preventDefault();
    if (!quickTitle.trim() || !/^\d{2}:\d{2}$/.test(quickTime)) return;
    setAdding(true);
    try {
      await onQuickAdd({
        title: quickTitle.trim(),
        dueDate: quickDate || toLocalDateStr(new Date()),
        dueTime: quickTime,
        recurrence: quickRecurrence,
        voiceEnabled: quickVoice,
        notifyTelegram: quickTelegram,
        notifyEmail: quickEmail,
      });
      setQuickTitle('');
      setQuickTime(defaultQuickTime());
    } finally {
      setAdding(false);
    }
  }

  if (loading && !summary) {
    return (
      <div className="space-y-6">
        <div className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-2 dark:border-slate-800 dark:bg-slate-900" />
          <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
        </div>
      </div>
    );
  }

  const stats = summary?.stats ?? {
    total: 0,
    completed: 0,
    pending: 0,
    todayTotal: 0,
    todayCompleted: 0,
    overdueCount: 0,
    dueSoonCount: 0,
    completionRate: 0,
  };

  const todayPct =
    stats.todayTotal > 0 ? Math.round((stats.todayCompleted / stats.todayTotal) * 100) : 0;
  const hour = now.getHours();
  const isMorning = hour >= 5 && hour < 12;
  const isDaytime = hour >= 12 && hour < 18;
  const greeting =
    lang === 'am'
      ? isMorning
        ? 'እንደምን አደሩ'
        : isDaytime
          ? 'እንደምን ዋሉ'
          : 'እንደምን አመሹ'
      : isMorning
        ? 'Good morning'
        : isDaytime
          ? 'Good afternoon'
          : 'Good evening';

  const nextDue = getNextDueTask(tasks, now.getTime());
  const weekly = summary?.weeklyActivity ?? [];
  const maxDayTotal = Math.max(1, ...weekly.map((d) => d.total));
  const pShort = priorityShortLabels[lang];
  const hasTasks = tasks.length > 0;
  const hasAlerts = Boolean(summary?.recentNotifications.length);

  return (
    <div className="space-y-6">
      {/* Executive overview banner */}
      <section className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:gap-5 sm:p-6 md:flex-row md:items-center dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-0">
          <p className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            {greeting}
          </p>
          {hasTasks && (
            <>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums">{stats.todayCompleted}</span> /{' '}
                <span className="font-mono tabular-nums">{stats.todayTotal}</span>{' '}
                {t(lang, 'tasksCompletedToday')} ·{' '}
                <span className="font-mono tabular-nums">{stats.overdueCount}</span>{' '}
                {t(lang, 'kpiOverdue').toLowerCase()}
              </p>
              <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                {nextDue ? (
                  <span className="truncate">
                    {t(lang, 'nextReminderLabel')}: {nextDue.task.title} (
                    <span className="font-mono tabular-nums">{nextDue.task.dueTime}</span> ·{' '}
                    {formatCountdown(lang, nextDue.triggerMs - now.getTime())})
                  </span>
                ) : (
                  <span>{t(lang, 'noUpcomingCountdown')}</span>
                )}
              </p>
            </>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-start gap-1 md:items-end">
          <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {now.toLocaleTimeString(lang === 'am' ? undefined : undefined, {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              hour12: lang !== 'am',
            })}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {formatLiveDate(now, lang)}
          </span>
          {hasTasks && (
            <div className="flex items-center gap-3">
              <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-100 sm:w-40 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-teal-600 transition-all duration-300 dark:bg-teal-500"
                  style={{ width: `${todayPct}%` }}
                />
              </div>
              <span className="font-mono text-xs font-medium tabular-nums text-slate-600 dark:text-slate-300">
                {todayPct}%
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Quick Add Task Bar with Exact Date, Time, Repeat & Channels */}
      <form
        onSubmit={handleQuickSubmit}
        className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder={t(lang, 'quickAddPlaceholder')}
            className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <input
              type="date"
              value={quickDate}
              onChange={(e) => setQuickDate(e.target.value)}
              aria-label={t(lang, 'fieldDate')}
              className="w-full min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs tabular-nums text-slate-800 focus:border-teal-600 focus:outline-none sm:w-auto dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <input
              type="time"
              step={60}
              value={quickTime}
              onChange={(e) => setQuickTime(e.target.value)}
              aria-label={t(lang, 'fieldTime')}
              className="w-full min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs tabular-nums text-slate-800 focus:border-teal-600 focus:outline-none sm:w-auto dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={adding || !quickTitle.trim()}
              className="col-span-2 inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-50 sm:col-span-1 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <Plus className="h-4 w-4" />
              {t(lang, 'quickAddButton')}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <Repeat className="h-3.5 w-3.5" />
            <select
              value={quickRecurrence}
              onChange={(e) => setQuickRecurrence(e.target.value as Recurrence)}
              aria-label={t(lang, 'fieldRecurrence')}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="daily">{recurrenceLabels[lang].daily}</option>
              <option value="weekdays">{recurrenceLabels[lang].weekdays}</option>
              <option value="weekly">{recurrenceLabels[lang].weekly}</option>
              <option value="monthly">{recurrenceLabels[lang].monthly}</option>
              <option value="none">{recurrenceLabels[lang].none}</option>
            </select>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={quickVoice}
              onChange={(e) => setQuickVoice(e.target.checked)}
              className="h-3.5 w-3.5 accent-teal-700 dark:accent-teal-500"
            />
            <Volume2 className="h-3.5 w-3.5" />
            <span>{channelLabels[lang].voice}</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={quickTelegram}
              onChange={(e) => setQuickTelegram(e.target.checked)}
              className="h-3.5 w-3.5 accent-teal-700 dark:accent-teal-500"
            />
            <Send className="h-3.5 w-3.5" />
            <span>{channelLabels[lang].telegram}</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={quickEmail}
              onChange={(e) => setQuickEmail(e.target.checked)}
              className="h-3.5 w-3.5 accent-teal-700 dark:accent-teal-500"
            />
            <Mail className="h-3.5 w-3.5" />
            <span>{channelLabels[lang].email}</span>
          </label>
        </div>
      </form>

      {/* Clean Empty State when the user has not added any tasks yet */}
      {!hasTasks ? (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
            <CalendarClock className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
            {t(lang, 'emptyDashboardTitle')}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
            {t(lang, 'emptyDashboardDesc')}
          </p>
          <button
            type="button"
            onClick={onNewTask}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <Plus className="h-4 w-4" />
            {t(lang, 'createFirstTask')}
          </button>
        </section>
      ) : (
        <>
          {/* KPI strip: shown ONLY once user adds real tasks */}
          <section className="grid grid-cols-2 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white md:grid-cols-4 md:divide-x md:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            <div className="px-6 py-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t(lang, 'kpiTodayTasks')}
              </p>
              <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                {stats.todayTotal}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums">{stats.todayCompleted}</span>{' '}
                {t(lang, 'done').toLowerCase()}
              </p>
            </div>

            <div className="px-6 py-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t(lang, 'kpiCompleted')}
              </p>
              <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {stats.completed}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums">{stats.completionRate}%</span>{' '}
                {t(lang, 'overallCompletion').toLowerCase()}
              </p>
            </div>

            <div className="px-6 py-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t(lang, 'kpiDueSoon')}
              </p>
              <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                {stats.dueSoonCount}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums">{stats.pending}</span>{' '}
                {t(lang, 'filterPending').toLowerCase()}
              </p>
            </div>

            <div className="px-6 py-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t(lang, 'kpiOverdue')}
              </p>
              <p
                className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${
                  stats.overdueCount > 0
                    ? 'text-red-700 dark:text-red-400'
                    : 'text-slate-900 dark:text-slate-50'
                }`}
              >
                {stats.overdueCount}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {t(lang, 'pendingPriority')}:{' '}
                <span className="font-mono tabular-nums">
                  {summary?.priorityBreakdown.high ?? 0}
                  {pShort.high} / {summary?.priorityBreakdown.medium ?? 0}
                  {pShort.medium} / {summary?.priorityBreakdown.low ?? 0}
                  {pShort.low}
                </span>
              </p>
            </div>
          </section>

      {/* Weekly Activity Chart + Today's Agenda */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Today's Schedule */}
        <section className="rounded-xl border border-slate-200 bg-white lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t(lang, 'todayAgendaTitle')}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
            >
              {t(lang, 'viewAll')}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {!summary?.todayAgenda.length ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              {t(lang, 'noAgendaToday')}
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {summary.todayAgenda.map((task) => {
                const isDone = task.status === 'completed';
                const nowMs = Date.now();
                const [y, m, d] = task.dueDate.split('-').map(Number);
                const [hh, mm] = task.dueTime.split(':').map(Number);
                const dueMs = new Date(y, m - 1, d, hh, mm).getTime();
                const isOverdue = !isDone && dueMs < nowMs;

                return (
                  <li
                    key={task.id}
                    className="flex items-start justify-between gap-4 px-6 py-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <button
                        type="button"
                        onClick={() => void onToggleComplete(task.id)}
                        className="mt-0.5 shrink-0 text-slate-400 transition-colors hover:text-teal-700 dark:hover:text-teal-400"
                        aria-label={isDone ? t(lang, 'reopen') : t(lang, 'markComplete')}
                      >
                        {isDone ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          className={`block truncate text-left text-sm font-medium hover:underline ${
                            isDone
                              ? 'text-slate-400 line-through dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums">{task.dueTime}</span>
                          <span aria-hidden="true">·</span>
                          <span>{categoryLabels[lang][task.category] ?? task.category}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              task.priority === 'high'
                                ? 'font-medium text-red-700 dark:text-red-400'
                                : task.priority === 'medium'
                                  ? 'font-medium text-amber-700 dark:text-amber-400'
                                  : ''
                            }
                          >
                            {priorityLabels[lang][task.priority]}
                          </span>
                          {task.recurrence !== 'none' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{recurrenceLabels[lang][task.recurrence]}</span>
                            </>
                          )}
                          {isOverdue && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-medium text-red-700 dark:text-red-400">
                                <AlertTriangle className="h-3 w-3" />
                                {t(lang, 'overdue')}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSpeakTask(task)}
                      className="shrink-0 rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-teal-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-400"
                      title={t(lang, 'speakAlert')}
                      aria-label={t(lang, 'speakAlert')}
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right Column: Weekly Activity + Upcoming + Categories */}
        <div className="space-y-6">
          {/* 7-Day Weekly Activity Chart */}
          <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t(lang, 'weeklyActivity')}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
              >
                {t(lang, 'navCalendar')}
              </button>
            </div>
            <div className="px-5 py-5">
              <div className="flex h-32 items-end justify-between gap-2">
                {weekly.map((day) => {
                  const totalH =
                    day.total > 0 ? Math.max(18, Math.round((day.total / maxDayTotal) * 100)) : 6;
                  const doneH =
                    day.total > 0 && day.completed > 0
                      ? Math.round((day.completed / day.total) * 100)
                      : 0;
                  return (
                    <div
                      key={day.date}
                      className="flex flex-1 flex-col items-center gap-2"
                      title={`${day.date}: ${day.completed}/${day.total}`}
                    >
                      <div className="flex h-24 w-full items-end justify-center">
                        <div
                          className="relative w-full max-w-[26px] overflow-hidden rounded-t-md bg-slate-200 dark:bg-slate-800"
                          style={{ height: `${totalH}%` }}
                        >
                          {doneH > 0 && (
                            <div
                              className="absolute bottom-0 left-0 right-0 bg-teal-600 dark:bg-teal-500"
                              style={{ height: `${doneH}%` }}
                            />
                          )}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] ${
                          day.isToday
                            ? 'font-semibold text-teal-700 dark:text-teal-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {lang === 'am' ? WEEKDAY_AM[day.label] ?? day.label : day.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t(lang, 'upcomingTitle')}
              </h2>
            </div>

            {!summary?.upcoming.length ? (
              <p className="px-6 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                {t(lang, 'noUpcoming')}
              </p>
            ) : (
              <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                {summary.upcoming.map((task) => (
                  <li key={task.id} className="px-6 py-3.5">
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      className="block w-full truncate text-left text-sm font-medium text-slate-900 hover:underline dark:text-slate-100"
                    >
                      {task.title}
                    </button>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      <span className="font-mono tabular-nums">
                        {task.dueDate} {task.dueTime}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{categoryLabels[lang][task.category] ?? task.category}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t(lang, 'categoryBreakdown')}
              </h2>
            </div>
            <div className="space-y-4 px-6 py-5">
              {!summary?.categories.length ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {t(lang, 'noTasksFound')}
                </p>
              ) : (
                summary.categories.map((cat) => {
                  const pct = cat.total > 0 ? Math.round((cat.completed / cat.total) * 100) : 0;
                  return (
                    <div key={cat.category} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {categoryLabels[lang][cat.category] ?? cat.category}
                        </span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {cat.completed}/{cat.total} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-teal-600 dark:bg-teal-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Recent Notification Activity — shown only once alerts exist */}
      {hasAlerts && (
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t(lang, 'recentAlerts')}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
            >
              {t(lang, 'viewAll')}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {summary!.recentNotifications.map((log) => (
              <li
                key={log.id}
                className="flex flex-col justify-between gap-1 px-6 py-3.5 sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {log.taskTitle}
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {channelLabels[lang][log.channel] ?? log.channel} ·{' '}
                    {log.errorDetail ? log.errorDetail : log.message}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3 text-xs">
                  <span
                    className={
                      log.status === 'sent'
                        ? 'font-medium text-emerald-700 dark:text-emerald-400'
                        : log.status === 'failed'
                          ? 'font-medium text-red-700 dark:text-red-400'
                          : 'text-slate-500 dark:text-slate-400'
                    }
                  >
                    {log.status === 'sent'
                      ? t(lang, 'statusSent')
                      : log.status === 'failed'
                        ? t(lang, 'statusFailed')
                        : log.status === 'queued'
                          ? t(lang, 'statusQueued')
                          : t(lang, 'statusSkipped')}
                  </span>
                  <span className="font-mono tabular-nums text-slate-400">
                    {new Date(log.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
        </>
      )}
    </div>
  );
}
