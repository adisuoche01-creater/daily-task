import { useEffect, useState, type FormEvent } from 'react';
import { Clock, Volume2, X } from 'lucide-react';
import {
  CATEGORIES,
  categoryLabels,
  formatReminderSpeech,
  priorityLabels,
  recurrenceLabels,
  t,
} from '../i18n';
import type { LanguageCode, Priority, Recurrence, TaskInput, TaskRecord } from '../types';

interface TaskModalProps {
  open: boolean;
  lang: LanguageCode;
  defaultReminderMinutes: number;
  defaultDate?: string | null;
  defaultTelegram?: boolean;
  defaultEmail?: boolean;
  editingTask: TaskRecord | null;
  onClose: () => void;
  onSubmit: (data: TaskInput, editingId?: number) => Promise<void>;
  onPreviewVoice?: (text: string) => void;
}

function getDefaultDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getDefaultTime(offsetMinutes = 60): string {
  const d = new Date(Date.now() + offsetMinutes * 60_000);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatOffsetPreset(offsetMinutes: number): { date: string; time: string } {
  const d = new Date(Date.now() + offsetMinutes * 60_000);
  return {
    date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
    time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
  };
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

export function TaskModal({
  open,
  lang,
  defaultReminderMinutes,
  defaultDate,
  defaultTelegram = false,
  defaultEmail = false,
  editingTask,
  onClose,
  onSubmit,
  onPreviewVoice,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Work');
  const [priority, setPriority] = useState<Priority>('medium');
  const [dueDate, setDueDate] = useState(getDefaultDate());
  const [dueTime, setDueTime] = useState(getDefaultTime(60));
  const [reminderMinutes, setReminderMinutes] = useState(defaultReminderMinutes);
  const [recurrence, setRecurrence] = useState<Recurrence>('none');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [notifyBrowser, setNotifyBrowser] = useState(true);
  const [notifyTelegram, setNotifyTelegram] = useState(defaultTelegram);
  const [notifyEmail, setNotifyEmail] = useState(defaultEmail);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description);
      setCategory(editingTask.category);
      setPriority(editingTask.priority);
      setDueDate(editingTask.dueDate);
      setDueTime(editingTask.dueTime);
      setReminderMinutes(editingTask.reminderMinutes);
      setRecurrence(editingTask.recurrence);
      setVoiceEnabled(editingTask.voiceEnabled);
      setNotifyBrowser(editingTask.notifyBrowser);
      setNotifyTelegram(editingTask.notifyTelegram);
      setNotifyEmail(editingTask.notifyEmail);
    } else {
      setTitle('');
      setDescription('');
      setCategory('Work');
      setPriority('medium');
      setDueDate(defaultDate || getDefaultDate());
      setDueTime(getDefaultTime(60));
      setReminderMinutes(defaultReminderMinutes);
      setRecurrence('none');
      setVoiceEnabled(true);
      setNotifyBrowser(true);
      setNotifyTelegram(defaultTelegram);
      setNotifyEmail(defaultEmail);
    }
  }, [open, editingTask, defaultReminderMinutes, defaultDate, defaultTelegram, defaultEmail]);

  if (!open) return null;

  const [parsedHour = '09', parsedMinute = '00'] = /^\d{2}:\d{2}$/.test(dueTime)
    ? dueTime.split(':')
    : ['09', '00'];

  const setHour = (hh: string) => setDueTime(`${hh}:${parsedMinute}`);
  const setMinute = (mm: string) => setDueTime(`${parsedHour}:${mm}`);

  const previewText = formatReminderSpeech(
    lang,
    title.trim() || (lang === 'am' ? 'የምሳ ሰዓት' : 'Lunch break'),
    dueTime
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError(t(lang, 'fieldTitleRequired'));
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(dueTime)) {
      setError(t(lang, 'fieldTimeInvalid'));
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onSubmit(
        {
          title: title.trim(),
          description: description.trim(),
          category,
          priority,
          dueDate,
          dueTime,
          reminderMinutes: Math.max(0, Math.min(1440, Math.floor(Number(reminderMinutes) || 0))),
          recurrence,
          voiceEnabled,
          notifyBrowser,
          notifyTelegram,
          notifyEmail,
        },
        editingTask?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t(lang, 'toastSaveFailed'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2
            id="task-modal-title"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            {editingTask ? t(lang, 'editTaskTitle') : t(lang, 'createTaskTitle')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            aria-label={t(lang, 'close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[82vh] space-y-5 overflow-y-auto px-6 py-5">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="task-title"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              {t(lang, 'fieldTitle')}
            </label>
            <input
              id="task-title"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t(lang, 'fieldTitlePlaceholder')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <div>
            <label
              htmlFor="task-desc"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              {t(lang, 'fieldDescription')}
            </label>
            <textarea
              id="task-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t(lang, 'fieldDescriptionPlaceholder')}
              className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          {/* Date + Full Custom Time Controls */}
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="task-date"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {t(lang, 'fieldDate')}
                </label>
                <input
                  id="task-date"
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="task-time"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  <Clock className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                  <span>{t(lang, 'fieldTime')}</span>
                </label>
                <input
                  id="task-time"
                  type="time"
                  step={60}
                  required
                  value={dueTime}
                  onChange={(e) => setDueTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Explicit Hour / Minute pickers for effortless mobile & PC selection */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="task-hour"
                  className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                >
                  {t(lang, 'fieldHour')} (00–23)
                </label>
                <select
                  id="task-hour"
                  value={parsedHour}
                  onChange={(e) => setHour(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="task-minute"
                  className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                >
                  {t(lang, 'fieldMinute')} (00–59)
                </label>
                <select
                  id="task-minute"
                  value={parsedMinute}
                  onChange={(e) => setMinute(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {MINUTES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quick time presets */}
            <div>
              <p className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {t(lang, 'fieldQuickTimes')}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: '+15m', action: () => formatOffsetPreset(15) },
                  { label: '+30m', action: () => formatOffsetPreset(30) },
                  { label: '+1h', action: () => formatOffsetPreset(60) },
                  { label: '08:00', action: () => ({ date: dueDate, time: '08:00' }) },
                  { label: '12:30', action: () => ({ date: dueDate, time: '12:30' }) },
                  { label: '18:00', action: () => ({ date: dueDate, time: '18:00' }) },
                  { label: '21:00', action: () => ({ date: dueDate, time: '21:00' }) },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      const next = preset.action();
                      setDueDate(next.date);
                      setDueTime(next.time);
                    }}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-[11px] font-medium tabular-nums text-slate-700 transition-colors hover:border-teal-600 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-teal-500 dark:hover:text-teal-300"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-category"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t(lang, 'fieldCategory')}
              </label>
              <select
                id="task-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {categoryLabels[lang][c] ?? c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-priority"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t(lang, 'fieldPriority')}
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {(['low', 'medium', 'high'] as Priority[]).map((p) => (
                  <option key={p} value={p}>
                    {priorityLabels[lang][p]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-reminder"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t(lang, 'fieldReminder')}
              </label>
              <input
                id="task-reminder"
                type="number"
                min={0}
                max={1440}
                value={reminderMinutes}
                onChange={(e) => setReminderMinutes(Math.max(0, Math.min(1440, Number(e.target.value) || 0)))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <div className="mt-1.5 flex flex-wrap gap-1">
                {[0, 5, 10, 15, 30, 60].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setReminderMinutes(val)}
                    className={`rounded px-2 py-0.5 font-mono text-[11px] tabular-nums transition-colors ${
                      reminderMinutes === val
                        ? 'bg-teal-700 text-white dark:bg-teal-600'
                        : 'border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
                    }`}
                  >
                    {val === 0 ? t(lang, 'atTime') : `${val}m`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="task-recurrence"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t(lang, 'fieldRecurrence')}
              </label>
              <select
                id="task-recurrence"
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as Recurrence)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {(['none', 'daily', 'weekdays', 'weekly', 'monthly'] as Recurrence[]).map((r) => (
                  <option key={r} value={r}>
                    {recurrenceLabels[lang][r]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <fieldset className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <legend className="mb-2.5 text-sm font-medium text-slate-700 dark:text-slate-300">
              {t(lang, 'fieldChannels')}
            </legend>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {[
                { label: t(lang, 'channelBrowser'), checked: notifyBrowser, set: setNotifyBrowser },
                { label: t(lang, 'channelVoice'), checked: voiceEnabled, set: setVoiceEnabled },
                { label: t(lang, 'channelTelegram'), checked: notifyTelegram, set: setNotifyTelegram },
                { label: t(lang, 'channelEmail'), checked: notifyEmail, set: setNotifyEmail },
              ].map((item) => (
                <label
                  key={item.label}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800/50"
                >
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => item.set(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-teal-700 dark:border-slate-600 dark:accent-teal-500"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {/* Spoken Reminder Preview */}
          {voiceEnabled && (
            <div className="flex flex-col justify-between gap-2 rounded-lg border border-teal-200 bg-teal-50/60 px-4 py-3 sm:flex-row sm:items-center dark:border-teal-900/60 dark:bg-teal-950/30">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-teal-800 dark:text-teal-300">
                  {t(lang, 'voicePreviewLabel')}
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-700 dark:text-slate-300">
                  “{previewText}”
                </p>
              </div>
              {onPreviewVoice && (
                <button
                  type="button"
                  onClick={() => onPreviewVoice(previewText)}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-teal-300 bg-white px-2.5 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-50 dark:border-teal-800 dark:bg-slate-900 dark:text-teal-300 dark:hover:bg-teal-950/50"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  {t(lang, 'previewVoiceBtn')}
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="whitespace-nowrap rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {t(lang, 'cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="whitespace-nowrap rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              {submitting ? t(lang, 'saving') : t(lang, 'save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
