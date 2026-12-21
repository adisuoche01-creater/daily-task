import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Plus,
  Volume2,
} from 'lucide-react';
import { categoryLabels, priorityLabels, t } from '../i18n';
import type { LanguageCode, TaskRecord } from '../types';

interface CalendarViewProps {
  lang: LanguageCode;
  tasks: TaskRecord[];
  onToggleComplete: (id: number) => Promise<void>;
  onEditTask: (task: TaskRecord) => void;
  onSpeakTask: (task: TaskRecord) => void;
  onAddTaskOnDate: (date: string) => void;
}

const WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAYS_AM = ['ሰኞ', 'ማክ', 'ረቡ', 'ሐሙ', 'ዓር', 'ቅዳ', 'እሁ'];

const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTHS_AM = [
  'ጃንዋሪ', 'ፌብሩዋሪ', 'ማርች', 'ኤፕሪል', 'ሜይ', 'ጁን',
  'ጁላይ', 'ኦገስት', 'ሴፕቴምበር', 'ኦክቶበር', 'ኖቬምበር', 'ዲሴምበር',
];

function isoDate(year: number, monthIdx: number, day: number): string {
  return `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function CalendarView({
  lang,
  tasks,
  onToggleComplete,
  onEditTask,
  onSpeakTask,
  onAddTaskOnDate,
}: CalendarViewProps) {
  const now = new Date();
  const todayStr = isoDate(now.getFullYear(), now.getMonth(), now.getDate());

  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth()); // 0..11
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, TaskRecord[]>();
    for (const task of tasks) {
      const list = map.get(task.dueDate) ?? [];
      list.push(task);
      map.set(task.dueDate, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.dueTime.localeCompare(b.dueTime));
    }
    return map;
  }, [tasks]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; date: string | null }> = [];
    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ day: null, date: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({ day: d, date: isoDate(year, month, d) });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: null, date: null });
    }
    return cells;
  }, [year, month]);

  const selectedTasks = tasksByDate.get(selectedDate) ?? [];
  const weekdays = lang === 'am' ? WEEKDAYS_AM : WEEKDAYS_EN;
  const monthLabel = `${(lang === 'am' ? MONTHS_AM : MONTHS_EN)[month]} ${year}`;

  function shiftMonth(delta: number) {
    const next = new Date(year, month + delta, 1);
    setYear(next.getFullYear());
    setMonth(next.getMonth());
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Monthly Grid */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <h2 className="text-base font-semibold text-slate-900 sm:text-lg dark:text-slate-100">
            {monthLabel}
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setYear(now.getFullYear());
                setMonth(now.getMonth());
                setSelectedDate(todayStr);
              }}
              className="whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {t(lang, 'filterToday')}
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label={t(lang, 'prevMonth')}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label={t(lang, 'nextMonth')}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
          {weekdays.map((wd) => (
            <div key={wd} className="py-2">
              {wd}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-1">
          {calendarCells.map((cell, idx) => {
            if (!cell.date || cell.day === null) {
              return <div key={`empty-${idx}`} className="h-12 sm:h-20" />;
            }
            const dayTasks = tasksByDate.get(cell.date) ?? [];
            const pendingCount = dayTasks.filter((tk) => tk.status === 'pending').length;
            const isSelected = cell.date === selectedDate;
            const isToday = cell.date === todayStr;

            return (
              <button
                key={cell.date}
                type="button"
                onClick={() => setSelectedDate(cell.date!)}
                className={`flex h-12 flex-col items-start justify-between rounded-lg border p-1.5 text-left transition-colors sm:h-20 sm:p-2 ${
                  isSelected
                    ? 'border-teal-600 bg-teal-50/70 dark:border-teal-500 dark:bg-teal-950/40'
                    : isToday
                      ? 'border-slate-300 bg-slate-50 dark:border-slate-600 dark:bg-slate-800/60'
                      : 'border-slate-100 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800/80 dark:bg-slate-900 dark:hover:border-slate-700'
                }`}
              >
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isSelected || isToday
                      ? 'font-semibold text-teal-800 dark:text-teal-300'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {cell.day}
                </span>
                {dayTasks.length > 0 && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      pendingCount > 0
                        ? 'font-medium text-teal-700 dark:text-teal-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {dayTasks.length}{' '}
                    {dayTasks.length === 1 ? t(lang, 'taskSingular') : t(lang, 'taskPlural')}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Day Agenda */}
      <section className="flex flex-col rounded-xl border border-slate-200 bg-white lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <p className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {selectedDate}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono tabular-nums">{selectedTasks.length}</span>{' '}
              {t(lang, 'navTasks').toLowerCase()}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onAddTaskOnDate(selectedDate)}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <Plus className="h-3.5 w-3.5" />
            {t(lang, 'newTask')}
          </button>
        </div>

        {selectedTasks.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            {t(lang, 'noTasksFound')}
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {selectedTasks.map((task) => {
              const isDone = task.status === 'completed';
              return (
                <li
                  key={task.id}
                  className="flex items-start justify-between gap-3 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => void onToggleComplete(task.id)}
                      className="mt-0.5 shrink-0 text-slate-400 hover:text-teal-700 dark:hover:text-teal-400"
                      aria-label={isDone ? t(lang, 'reopen') : t(lang, 'markComplete')}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Circle className="h-4 w-4" />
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
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono tabular-nums">{task.dueTime}</span> ·{' '}
                        {categoryLabels[lang][task.category] ?? task.category} ·{' '}
                        {priorityLabels[lang][task.priority]}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSpeakTask(task)}
                    className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-400"
                    title={t(lang, 'speakAlert')}
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
