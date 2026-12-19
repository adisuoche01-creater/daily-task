import type {
  AppSettings,
  DashboardSummary,
  NoteRecord,
  NotificationLogRecord,
  TaskInput,
  TaskRecord,
  WeeklyDayPoint,
} from '../types';

let activeUserScope = 'anon';

function keyFor(name: 'tasks' | 'notes' | 'logs' | 'settings' | 'queue' | 'fired'): string {
  return `adtrs_u_${activeUserScope}_${name}_v2`;
}

// Clean up any legacy pre-login un-scoped keys so old data never bleeds between users
const LEGACY_KEYS = [
  'adtrs_cache_tasks_v1',
  'adtrs_cache_notes_v1',
  'adtrs_cache_logs_v1',
  'adtrs_cache_settings_v1',
  'adtrs_offline_queue_v1',
  'adtrs_local_fired_v1',
];

function clearLegacyKeys(): void {
  try {
    for (const k of LEGACY_KEYS) {
      localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage errors
  }
}

export type OfflineMutation =
  | { id: string; kind: 'createTask'; payload: TaskInput; tempId: number }
  | { id: string; kind: 'updateTask'; taskId: number; payload: Partial<TaskInput> & { status?: 'pending' | 'completed' } }
  | { id: string; kind: 'deleteTask'; taskId: number }
  | { id: string; kind: 'toggleComplete'; taskId: number }
  | { id: string; kind: 'snoozeTask'; taskId: number; minutes: number }
  | { id: string; kind: 'createNote'; payload: { title: string; content?: string; taskId?: number | null; pinned?: boolean }; tempId: number }
  | { id: string; kind: 'updateNote'; noteId: number; payload: { title?: string; content?: string; taskId?: number | null; pinned?: boolean } }
  | { id: string; kind: 'deleteNote'; noteId: number }
  | { id: string; kind: 'updateSettings'; payload: Record<string, unknown> };

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function safeRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export const offlineCache = {
  setActiveUser(userId: number | null): void {
    clearLegacyKeys();
    activeUserScope = userId ? String(userId) : 'anon';
  },

  clearUserCache(userId: number | null): void {
    const scope = userId ? String(userId) : activeUserScope;
    for (const name of ['tasks', 'notes', 'logs', 'settings', 'queue', 'fired'] as const) {
      safeRemove(`adtrs_u_${scope}_${name}_v2`);
    }
    clearLegacyKeys();
  },

  saveSnapshot(data: {
    tasks?: TaskRecord[];
    notes?: NoteRecord[];
    logs?: NotificationLogRecord[];
    settings?: AppSettings;
  }): void {
    if (activeUserScope === 'anon') return;
    if (data.tasks) safeWrite(keyFor('tasks'), data.tasks);
    if (data.notes) safeWrite(keyFor('notes'), data.notes);
    if (data.logs) safeWrite(keyFor('logs'), data.logs);
    if (data.settings) safeWrite(keyFor('settings'), data.settings);
  },

  loadTasks: (): TaskRecord[] =>
    activeUserScope === 'anon' ? [] : safeRead<TaskRecord[]>(keyFor('tasks'), []),
  loadNotes: (): NoteRecord[] =>
    activeUserScope === 'anon' ? [] : safeRead<NoteRecord[]>(keyFor('notes'), []),
  loadLogs: (): NotificationLogRecord[] =>
    activeUserScope === 'anon' ? [] : safeRead<NotificationLogRecord[]>(keyFor('logs'), []),
  loadSettings: (): AppSettings | null =>
    activeUserScope === 'anon' ? null : safeRead<AppSettings | null>(keyFor('settings'), null),

  saveTasks: (tasks: TaskRecord[]) => {
    if (activeUserScope !== 'anon') safeWrite(keyFor('tasks'), tasks);
  },
  saveNotes: (notes: NoteRecord[]) => {
    if (activeUserScope !== 'anon') safeWrite(keyFor('notes'), notes);
  },
  saveLogs: (logs: NotificationLogRecord[]) => {
    if (activeUserScope !== 'anon') safeWrite(keyFor('logs'), logs);
  },
  saveSettings: (settings: AppSettings) => {
    if (activeUserScope !== 'anon') safeWrite(keyFor('settings'), settings);
  },

  getQueue: (): OfflineMutation[] =>
    activeUserScope === 'anon' ? [] : safeRead<OfflineMutation[]>(keyFor('queue'), []),
  enqueue(mutation: OfflineMutation): OfflineMutation[] {
    if (activeUserScope === 'anon') return [];
    const q = safeRead<OfflineMutation[]>(keyFor('queue'), []);
    q.push(mutation);
    safeWrite(keyFor('queue'), q);
    return q;
  },
  setQueue(q: OfflineMutation[]): void {
    if (activeUserScope !== 'anon') safeWrite(keyFor('queue'), q);
  },
  clearQueue(): void {
    if (activeUserScope !== 'anon') safeWrite(keyFor('queue'), []);
  },

  hasFiredLocally(key: string): boolean {
    if (activeUserScope === 'anon') return false;
    const map = safeRead<Record<string, number>>(keyFor('fired'), {});
    return Boolean(map[key]);
  },
  markFiredLocally(key: string): void {
    if (activeUserScope === 'anon') return;
    const map = safeRead<Record<string, number>>(keyFor('fired'), {});
    const now = Date.now();
    for (const [k, ts] of Object.entries(map)) {
      if (now - ts > 3 * 24 * 60 * 60_000) delete map[k];
    }
    map[key] = now;
    safeWrite(keyFor('fired'), map);
  },
};

export function toLocalDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function buildDashboardFromLocal(
  tasks: TaskRecord[],
  logs: NotificationLogRecord[]
): DashboardSummary {
  const now = new Date();
  const nowMs = now.getTime();
  const today = toLocalDateStr(now);
  const next24h = nowMs + 24 * 60 * 60_000;

  let completed = 0;
  let pending = 0;
  let todayTotal = 0;
  let todayCompleted = 0;
  let overdueCount = 0;
  let dueSoonCount = 0;

  const categoryMap = new Map<string, { total: number; completed: number }>();
  const priorityBreakdown = { low: 0, medium: 0, high: 0 };

  const taskDueMs = (task: TaskRecord): number => {
    const [y, m, d] = task.dueDate.split('-').map(Number);
    const [hh, mm] = task.dueTime.split(':').map(Number);
    return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0).getTime();
  };

  for (const task of tasks) {
    const isDone = task.status === 'completed';
    if (isDone) completed += 1;
    else {
      pending += 1;
      priorityBreakdown[task.priority] = (priorityBreakdown[task.priority] ?? 0) + 1;
      const due = taskDueMs(task);
      if (due < nowMs) overdueCount += 1;
      else if (due <= next24h) dueSoonCount += 1;
    }

    if (task.dueDate === today) {
      todayTotal += 1;
      if (isDone) todayCompleted += 1;
    }

    const cat = categoryMap.get(task.category) ?? { total: 0, completed: 0 };
    cat.total += 1;
    if (isDone) cat.completed += 1;
    categoryMap.set(task.category, cat);
  }

  const total = tasks.length;
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  const todayAgenda = tasks
    .filter((t) => t.dueDate === today)
    .sort((a, b) => a.dueTime.localeCompare(b.dueTime));

  const upcoming = tasks
    .filter((t) => t.status === 'pending' && taskDueMs(t) >= nowMs)
    .sort((a, b) => taskDueMs(a) - taskDueMs(b))
    .slice(0, 5);

  const categories = Array.from(categoryMap.entries())
    .map(([category, v]) => ({ category, ...v }))
    .sort((a, b) => b.total - a.total);

  // Build Monday..Sunday weekly activity for current week
  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const jsDay = now.getDay();
  const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
  const weeklyActivity: WeeklyDayPoint[] = dayNames.map((label, idx) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset + idx);
    const dateStr = toLocalDateStr(d);
    const dayTasks = tasks.filter((t) => t.dueDate === dateStr);
    return {
      date: dateStr,
      label,
      total: dayTasks.length,
      completed: dayTasks.filter((t) => t.status === 'completed').length,
      isToday: dateStr === today,
    };
  });

  return {
    today,
    stats: {
      total,
      completed,
      pending,
      todayTotal,
      todayCompleted,
      overdueCount,
      dueSoonCount,
      completionRate,
    },
    todayAgenda,
    upcoming,
    categories,
    priorityBreakdown,
    recentNotifications: logs.slice(0, 6),
    weeklyActivity,
  };
}

export function isInQuietHours(now: Date, start: string, end: string): boolean {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  const s = sh * 60 + sm;
  const e = eh * 60 + em;
  if (s === e) return false;
  return s < e ? cur >= s && cur < e : cur >= s || cur < e;
}

export function getNextDueTask(tasks: TaskRecord[], nowMs = Date.now()): {
  task: TaskRecord;
  triggerMs: number;
  dueMs: number;
} | null {
  let best: { task: TaskRecord; triggerMs: number; dueMs: number } | null = null;
  for (const task of tasks) {
    if (task.status !== 'pending') continue;
    const [y, m, d] = task.dueDate.split('-').map(Number);
    const [hh, mm] = task.dueTime.split(':').map(Number);
    const dueMs = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0).getTime();
    const snoozeMs = task.snoozedUntil ? new Date(task.snoozedUntil).getTime() : 0;
    const triggerMs = snoozeMs > nowMs ? snoozeMs : dueMs - task.reminderMinutes * 60_000;
    if (dueMs < nowMs - 60_000 && snoozeMs <= nowMs) continue;
    if (!best || triggerMs < best.triggerMs) {
      best = { task, triggerMs, dueMs };
    }
  }
  return best;
}

export function nextRecurrenceDateLocal(dueDate: string, recurrence: TaskRecord['recurrence']): string | null {
  if (recurrence === 'none') return null;
  const [y, m, d] = dueDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  if (Number.isNaN(dt.getTime())) return null;
  if (recurrence === 'daily') dt.setDate(dt.getDate() + 1);
  else if (recurrence === 'weekdays') {
    do {
      dt.setDate(dt.getDate() + 1);
    } while (dt.getDay() === 0 || dt.getDay() === 6);
  } else if (recurrence === 'weekly') dt.setDate(dt.getDate() + 7);
  else if (recurrence === 'monthly') dt.setMonth(dt.getMonth() + 1);
  return toLocalDateStr(dt);
}
