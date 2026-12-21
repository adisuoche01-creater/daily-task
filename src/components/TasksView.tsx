import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Download,
  Edit2,
  Search,
  Send,
  Trash2,
  Volume2,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import { CATEGORIES, categoryLabels, channelLabels, priorityLabels, recurrenceLabels, t } from '../i18n';
import type { LanguageCode, Priority, TaskRecord } from '../types';

type FilterTab = 'all' | 'today' | 'pending' | 'completed' | 'overdue';

interface TasksViewProps {
  lang: LanguageCode;
  tasks: TaskRecord[];
  onNewTask: () => void;
  onEditTask: (task: TaskRecord) => void;
  onDeleteTask: (id: number) => Promise<void>;
  onToggleComplete: (id: number) => Promise<void>;
  onSnooze: (id: number, minutes: number) => Promise<void>;
  onSpeakTask: (task: TaskRecord) => void;
  onSendAlertNow: (task: TaskRecord) => Promise<void>;
}

function getToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isTaskOverdue(task: TaskRecord, nowMs: number): boolean {
  if (task.status === 'completed') return false;
  const [y, m, d] = task.dueDate.split('-').map(Number);
  const [hh, mm] = task.dueTime.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm).getTime() < nowMs;
}

export function TasksView({
  lang,
  tasks,
  onNewTask,
  onEditTask,
  onDeleteTask,
  onToggleComplete,
  onSnooze,
  onSpeakTask,
  onSendAlertNow,
}: TasksViewProps) {
  const [tab, setTab] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectHint, setSelectHint] = useState(false);

  const today = getToday();
  const nowMs = Date.now();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (tab === 'today' && task.dueDate !== today) return false;
      if (tab === 'pending' && task.status !== 'pending') return false;
      if (tab === 'completed' && task.status !== 'completed') return false;
      if (tab === 'overdue' && !isTaskOverdue(task, nowMs)) return false;
      if (categoryFilter !== 'all' && task.category !== categoryFilter) return false;
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
      if (
        q &&
        !task.title.toLowerCase().includes(q) &&
        !task.description.toLowerCase().includes(q) &&
        !task.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, tab, search, categoryFilter, priorityFilter, today, nowMs]);

  function handleExportCsv() {
    const headers = ['ID', 'Title', 'Category', 'Priority', 'Status', 'Due Date', 'Due Time', 'Recurrence'];
    const escapeCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = filtered.map((task) => [
      task.id,
      task.title,
      task.category,
      task.priority,
      task.status,
      task.dueDate,
      task.dueTime,
      task.recurrence,
    ]);
    const csv = [headers, ...rows].map((r) => r.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daily-tasks-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSendNow(task: TaskRecord) {
    setSendingId(task.id);
    try {
      await onSendAlertNow(task);
    } finally {
      setSendingId(null);
    }
  }

  const selectedTask = useMemo(
    () => filtered.find((item) => item.id === selectedId) ?? null,
    [filtered, selectedId]
  );

  function requireSelected(): TaskRecord | null {
    if (selectedTask) return selectedTask;
    setSelectHint(true);
    window.setTimeout(() => setSelectHint(false), 2600);
    return null;
  }

  const tabs: Array<{ id: FilterTab; label: string }> = [
    { id: 'all', label: t(lang, 'filterAll') },
    { id: 'today', label: t(lang, 'filterToday') },
    { id: 'pending', label: t(lang, 'filterPending') },
    { id: 'overdue', label: t(lang, 'filterOverdue') },
    { id: 'completed', label: t(lang, 'filterCompleted') },
  ];

  return (
    <div className="space-y-6">
      {/* Segmented Filter Tabs + Export */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800/80">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === item.id
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex w-fit shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Download className="h-3.5 w-3.5" />
          {t(lang, 'exportCsv')}
        </button>
      </div>

      {/* Search & Dropdown Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <div className="relative sm:col-span-3 lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(lang, 'searchTasks')}
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <option value="all">{t(lang, 'allCategories')}</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {categoryLabels[lang][c] ?? c}
            </option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as 'all' | Priority)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <option value="all">{t(lang, 'allPriorities')}</option>
          <option value="high">{priorityLabels[lang].high}</option>
          <option value="medium">{priorityLabels[lang].medium}</option>
          <option value="low">{priorityLabels[lang].low}</option>
        </select>
      </div>

      {/* Tasks Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">{t(lang, 'noTasksFound')}</p>
            <button
              type="button"
              onClick={onNewTask}
              className="mt-4 inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <Plus className="h-4 w-4" />
              {t(lang, 'createFirstTask')}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                  <th className="px-5 py-3">{t(lang, 'colTask')}</th>
                  <th className="whitespace-nowrap px-4 py-3">{t(lang, 'colSchedule')}</th>
                  <th className="whitespace-nowrap px-4 py-3">{t(lang, 'colPriority')}</th>
                  <th className="whitespace-nowrap px-4 py-3">{t(lang, 'colChannels')}</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right">{t(lang, 'colActions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filtered.map((task) => {
                  const isDone = task.status === 'completed';
                  const overdue = isTaskOverdue(task, nowMs);
                  const activeChannels = [
                    task.notifyBrowser ? channelLabels[lang].browser : null,
                    task.voiceEnabled ? channelLabels[lang].voice : null,
                    task.notifyTelegram ? channelLabels[lang].telegram : null,
                    task.notifyEmail ? channelLabels[lang].email : null,
                  ].filter(Boolean);

                  return (
                    <tr
                      key={task.id}
                      onClick={() => {
                        setSelectedId(task.id);
                        setSelectHint(false);
                      }}
                      className={`cursor-pointer transition-colors ${
                        selectedTask?.id === task.id
                          ? 'bg-teal-50/70 dark:bg-teal-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="max-w-md px-5 py-3.5">
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() => void onToggleComplete(task.id)}
                            className="mt-0.5 shrink-0 text-slate-400 hover:text-teal-700 dark:hover:text-teal-400"
                            aria-label={isDone ? t(lang, 'reopen') : t(lang, 'markComplete')}
                          >
                            {isDone ? (
                              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Circle className="h-5 w-5" />
                            )}
                          </button>
                          <div className="min-w-0">
                            <p
                              className={`font-medium ${
                                isDone
                                  ? 'text-slate-400 line-through dark:text-slate-500'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {task.title}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {categoryLabels[lang][task.category] ?? task.category}
                              {task.recurrence !== 'none'
                                ? ` · ${recurrenceLabels[lang][task.recurrence]}`
                                : ''}
                              {task.description ? ` · ${task.description}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        <div>{task.dueDate}</div>
                        <div
                          className={
                            overdue
                              ? 'font-medium text-red-700 dark:text-red-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {task.dueTime}
                          {overdue ? ` · ${t(lang, 'overdue')}` : ''}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-xs font-medium">
                        <span
                          className={
                            task.priority === 'high'
                              ? 'text-red-700 dark:text-red-400'
                              : task.priority === 'medium'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-600 dark:text-slate-400'
                          }
                        >
                          {priorityLabels[lang][task.priority]}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                        {activeChannels.length > 0 ? activeChannels.join(' · ') : '—'}
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSpeakTask(task)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-400"
                            title={t(lang, 'speakAlert')}
                            aria-label={t(lang, 'speakAlert')}
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                          {!isDone && (
                            <button
                              type="button"
                              onClick={() => void onSnooze(task.id, 15)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-amber-400"
                              title={t(lang, 'snooze15')}
                              aria-label={t(lang, 'snooze15')}
                            >
                              <Clock className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={sendingId === task.id}
                            onClick={() => void handleSendNow(task)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-700 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-400"
                            title={t(lang, 'sendNow')}
                            aria-label={t(lang, 'sendNow')}
                          >
                            <Send className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditTask(task)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                            title={t(lang, 'edit')}
                            aria-label={t(lang, 'edit')}
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          {confirmDeleteId === task.id ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteTask(task.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded-md bg-red-600 px-2 py-1 text-xs font-medium text-white hover:bg-red-700"
                            >
                              {t(lang, 'delete')}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(task.id)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                              title={t(lang, 'delete')}
                              aria-label={t(lang, 'delete')}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Bottom action bar matching screenshot */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200 bg-slate-50/60 px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const target = requireSelected();
                if (target) void onToggleComplete(target.id);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              {selectedTask?.status === 'completed' ? (
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>
                {selectedTask?.status === 'completed'
                  ? t(lang, 'reopen')
                  : t(lang, 'markComplete')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                const target = requireSelected();
                if (target) onEditTask(target);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Edit2 className="h-3.5 w-3.5 shrink-0" />
              <span>{t(lang, 'edit')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const target = requireSelected();
                if (target) void onSnooze(target.id, 15);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>{t(lang, 'snooze15')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const target = requireSelected();
                if (target) onSpeakTask(target);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Volume2 className="h-3.5 w-3.5 shrink-0" />
              <span>{t(lang, 'speakAlert')}</span>
            </button>

            <button
              type="button"
              disabled={selectedTask !== null && sendingId === selectedTask.id}
              onClick={() => {
                const target = requireSelected();
                if (target) void handleSendNow(target);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Send className="h-3.5 w-3.5 shrink-0" />
              <span>{t(lang, 'sendNow')}</span>
            </button>

            {selectedTask && confirmDeleteId === selectedTask.id ? (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteTask(selectedTask.id);
                    setConfirmDeleteId(null);
                    setSelectedId(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-800"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" />
                  <span>{lang === 'am' ? 'አረጋግጥ' : 'Confirm'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  aria-label={t(lang, 'cancel')}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const target = requireSelected();
                  if (target) setConfirmDeleteId(target.id);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-800"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                <span>{t(lang, 'delete')}</span>
              </button>
            )}
          </div>

          <span className="text-xs text-slate-500 dark:text-slate-400">
            {selectHint
              ? lang === 'am'
                ? 'እባክዎ መጀመሪያ ከሰንጠረዡ አንድ ተግባር ይምረጡ።'
                : 'Select a task from the table first.'
              : lang === 'am'
                ? `ጠቅላላ፦ ${filtered.length} ተግባራት`
                : `${filtered.length} task(s)`}
          </span>
        </div>
      </div>
    </div>
  );
}
