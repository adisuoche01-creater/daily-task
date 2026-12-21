import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  Sun,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import { AlertsView } from './components/AlertsView';
import { AuthScreen } from './components/AuthScreen';
import { CalendarView } from './components/CalendarView';
import { DashboardView, type QuickAddPayload } from './components/DashboardView';
import { NotepadView } from './components/NotepadView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsView } from './components/SettingsView';
import { TaskModal } from './components/TaskModal';
import { TasksView } from './components/TasksView';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { formatReminderSpeech, t } from './i18n';
import { api, onUnauthorized, setAuthToken } from './services/api';
import {
  buildDashboardFromLocal,
  isInQuietHours,
  nextRecurrenceDateLocal,
  offlineCache,
  toLocalDateStr,
  type OfflineMutation,
} from './services/offlineStore';
import {
  getBrowserNotificationPermission,
  playChime,
  requestBrowserNotificationPermission,
  showBrowserNotification,
  speakText,
  stopSpeech,
} from './services/voiceService';
import type {
  AppSettings,
  AppView,
  AuthUser,
  DashboardSummary,
  LanguageCode,
  LiveAlertEvent,
  NoteRecord,
  NotificationLogRecord,
  TaskInput,
  TaskRecord,
  ThemeMode,
} from './types';

interface ActiveAlarm {
  taskId: number | null;
  title: string;
  dueTime: string;
  message: string;
}

function makeOfflineId(): string {
  return `off_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [uiLang, setUiLang] = useState<LanguageCode>(() => {
    try {
      return localStorage.getItem('adtrs_ui_lang') === 'am' ? 'am' : 'en';
    } catch {
      return 'en';
    }
  });
  const [uiTheme, setUiTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem('adtrs_ui_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [view, setView] = useState<AppView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isOnline = useOnlineStatus();
  const [pendingSync, setPendingSync] = useState<number>(0);
  const [syncing, setSyncing] = useState(false);
  const [serverReachable, setServerReachable] = useState(true);

  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [logs, setLogs] = useState<NotificationLogRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskRecord | null>(null);
  const [defaultModalDate, setDefaultModalDate] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeAlarm, setActiveAlarm] = useState<ActiveAlarm | null>(null);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );

  const [toast, setToast] = useState<{ text: string; kind: 'ok' | 'err' | 'alert' } | null>(null);
  const syncingRef = useRef(false);

  const lang: LanguageCode = settings?.language ?? uiLang;
  const activeTheme: ThemeMode = settings?.theme ?? uiTheme;

  useEffect(() => {
    document.title = t(lang, 'brand');
    document.documentElement.lang = lang;
  }, [lang]);

  const showToast = useCallback((text: string, kind: 'ok' | 'err' | 'alert' = 'ok') => {
    setToast({ text, kind });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  }, []);

  const rebuildLocalView = useCallback(
    (nextTasks: TaskRecord[], nextLogs: NotificationLogRecord[]) => {
      setDashboard(buildDashboardFromLocal(nextTasks, nextLogs));
    },
    []
  );

  const refreshAll = useCallback(async () => {
    try {
      const [d, taskList, noteList, logList, s] = await Promise.all([
        api.getDashboard(),
        api.getTasks(),
        api.getNotes(),
        api.getNotifications(150),
        api.getSettings(),
      ]);
      setDashboard(d);
      setTasks(taskList);
      setNotes(noteList);
      setLogs(logList);
      setSettings(s);
      setServerReachable(true);
      offlineCache.saveSnapshot({
        tasks: taskList,
        notes: noteList,
        logs: logList,
        settings: s,
      });
    } catch {
      setServerReachable(false);
      const cachedTasks = offlineCache.loadTasks();
      const cachedNotes = offlineCache.loadNotes();
      const cachedLogs = offlineCache.loadLogs();
      const cachedSettings = offlineCache.loadSettings();
      setTasks(cachedTasks);
      setNotes(cachedNotes);
      setLogs(cachedLogs);
      if (cachedSettings) setSettings(cachedSettings);
      setDashboard(buildDashboardFromLocal(cachedTasks, cachedLogs));
    }
  }, []);

  const flushOfflineQueue = useCallback(async () => {
    if (syncingRef.current) return;
    const queue = offlineCache.getQueue();
    if (queue.length === 0) return;

    syncingRef.current = true;
    setSyncing(true);
    const remaining: OfflineMutation[] = [];
    const taskIdMap = new Map<number, number>();
    const noteIdMap = new Map<number, number>();

    try {
      for (const item of queue) {
        try {
          if (item.kind === 'createTask') {
            const created = await api.createTask(item.payload);
            taskIdMap.set(item.tempId, created.id);
          } else if (item.kind === 'updateTask') {
            const realId = taskIdMap.get(item.taskId) ?? item.taskId;
            if (realId > 0) await api.updateTask(realId, item.payload);
          } else if (item.kind === 'deleteTask') {
            const realId = taskIdMap.get(item.taskId) ?? item.taskId;
            if (realId > 0) await api.deleteTask(realId);
          } else if (item.kind === 'toggleComplete') {
            const realId = taskIdMap.get(item.taskId) ?? item.taskId;
            if (realId > 0) await api.toggleCompleteTask(realId);
          } else if (item.kind === 'snoozeTask') {
            const realId = taskIdMap.get(item.taskId) ?? item.taskId;
            if (realId > 0) await api.snoozeTask(realId, item.minutes);
          } else if (item.kind === 'createNote') {
            const created = await api.createNote(item.payload);
            noteIdMap.set(item.tempId, created.id);
          } else if (item.kind === 'updateNote') {
            const realId = noteIdMap.get(item.noteId) ?? item.noteId;
            if (realId > 0) await api.updateNote(realId, item.payload);
          } else if (item.kind === 'deleteNote') {
            const realId = noteIdMap.get(item.noteId) ?? item.noteId;
            if (realId > 0) await api.deleteNote(realId);
          } else if (item.kind === 'updateSettings') {
            await api.updateSettings(item.payload);
          }
        } catch {
          remaining.push(item);
        }
      }
      offlineCache.setQueue(remaining);
      setPendingSync(remaining.length);
      if (remaining.length < queue.length) {
        await refreshAll();
        if (remaining.length === 0) {
          showToast(t(lang, 'syncCompleted'), 'ok');
        }
      }
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [lang, refreshAll, showToast]);

  const handleSignOut = useCallback(
    async (options?: { expired?: boolean; wipeCache?: boolean }) => {
      const exitingUserId = authUser?.id ?? null;
      stopSpeech();
      setActiveAlarm(null);
      if (!options?.expired) {
        await api.logout().catch(() => undefined);
      }
      setAuthToken(null);
      if (options?.wipeCache !== false) {
        offlineCache.clearUserCache(exitingUserId);
      }
      offlineCache.setActiveUser(null);
      setAuthUser(null);
      setTasks([]);
      setNotes([]);
      setLogs([]);
      setDashboard(null);
      setSettings(null);
      setPendingSync(0);
      setView('dashboard');
      setAuthNotice(options?.expired ? t(lang, 'authSessionExpired') : null);
    },
    [authUser?.id, lang]
  );

  useEffect(() => {
    onUnauthorized(() => {
      void handleSignOut({ expired: true, wipeCache: false });
    });
    return () => onUnauthorized(null);
  }, [handleSignOut]);

  useEffect(() => {
    if (!authUser) return;
    offlineCache.setActiveUser(authUser.id);
    setPendingSync(offlineCache.getQueue().length);
    setLoading(true);
    void refreshAll()
      .then(() => {
        if (navigator.onLine && offlineCache.getQueue().length > 0) {
          void flushOfflineQueue();
        }
      })
      .finally(() => setLoading(false));
  }, [authUser, refreshAll, flushOfflineQueue]);

  // Auto-sync when connectivity returns
  useEffect(() => {
    if (!authUser) return;
    if (isOnline && offlineCache.getQueue().length > 0) {
      void flushOfflineQueue();
    } else if (isOnline) {
      void refreshAll();
    }
  }, [authUser, isOnline, flushOfflineQueue, refreshAll]);

  // Keep <html lang> and dark mode synchronized
  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    if (activeTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('adtrs_ui_lang', lang);
      localStorage.setItem('adtrs_ui_theme', activeTheme);
    } catch {
      // Ignore storage errors
    }
  }, [lang, activeTheme]);

  const speakAlertMessage = useCallback(
    (message: string) => {
      playChime(settings?.chimeType ?? 'bell', settings?.voiceVolume ?? 0.85);
      speakText(message, {
        voiceName: settings?.voiceName,
        gender: settings?.voiceGender ?? 'female',
        rate: settings?.voiceRate ?? 1,
        volume: settings?.voiceVolume ?? 0.9,
        lang,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    },
    [lang, settings]
  );

  // Real-time SSE listener using single-use authenticated ticket
  useEffect(() => {
    if (!isOnline || !authUser) return;
    let active = true;
    let es: EventSource | null = null;
    let retryTimer: number | null = null;

    const connect = async () => {
      try {
        const { ticket } = await api.getSseTicket();
        if (!active) return;
        es = new EventSource(`/api/events?ticket=${encodeURIComponent(ticket)}`);
        es.onmessage = (evt) => {
          try {
            const alert = JSON.parse(evt.data) as LiveAlertEvent;
            const localizedMsg = alert.message;
            const fireKey = `task_${alert.taskId}_${new Date().toISOString().slice(0, 16)}`;
            offlineCache.markFiredLocally(fireKey);

            setActiveAlarm({
              taskId: alert.taskId,
              title: alert.title,
              dueTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              message: localizedMsg,
            });
            showToast(localizedMsg, 'alert');

            if (settings) {
              playChime(settings.chimeType, settings.voiceVolume);
              if (alert.voiceEnabled && settings.voiceEnabled) {
                speakText(localizedMsg, {
                  voiceName: settings.voiceName,
                  gender: settings.voiceGender ?? 'female',
                  rate: settings.voiceRate,
                  volume: settings.voiceVolume,
                  lang: settings.language,
                  onStart: () => setIsSpeaking(true),
                  onEnd: () => setIsSpeaking(false),
                });
              }
              if (alert.notifyBrowser && settings.browserNotificationsEnabled) {
                showBrowserNotification(alert.title, localizedMsg);
              }
            }
            void refreshAll();
          } catch {
            // Ignore keepalive frames
          }
        };
        es.onerror = () => {
          es?.close();
          es = null;
          if (active) {
            retryTimer = window.setTimeout(() => {
              void connect();
            }, 8_000);
          }
        };
      } catch {
        // Retry softly if temporarily offline
      }
    };

    void connect();
    return () => {
      active = false;
      if (retryTimer) window.clearTimeout(retryTimer);
      es?.close();
    };
  }, [isOnline, authUser, settings, refreshAll, showToast]);

  // Client-side automated reminder scheduler (works even COMPLETELY OFFLINE!)
  useEffect(() => {
    if (!authUser) return;
    const checkLocalReminders = () => {
      const now = new Date();
      const nowMs = now.getTime();
      if (
        settings?.quietHoursEnabled &&
        isInQuietHours(now, settings.quietHoursStart, settings.quietHoursEnd)
      ) {
        return;
      }

      for (const task of tasks) {
        if (task.status !== 'pending') continue;
        const [y, m, d] = task.dueDate.split('-').map(Number);
        const [hh, mm] = task.dueTime.split(':').map(Number);
        if ([y, m, d, hh, mm].some((n) => Number.isNaN(n))) continue;
        const dueMs = new Date(y, m - 1, d, hh, mm).getTime();
        const snoozeMs = task.snoozedUntil ? new Date(task.snoozedUntil).getTime() : 0;
        const targetMs = snoozeMs > 0 ? snoozeMs : dueMs - task.reminderMinutes * 60_000;

        // Fire if within [targetMs, targetMs + 90s] (handles throttled tabs gently)
        const dueWindow = nowMs >= targetMs && nowMs <= targetMs + 90_000;
        if (!dueWindow) continue;

        const key = `${task.id}_${task.dueDate}_${task.dueTime}_${snoozeMs > 0 ? Math.floor(snoozeMs / 60_000) : 'orig'}`;
        if (offlineCache.hasFiredLocally(key)) continue;

        // If online and server is reachable, let SSE handle server-backed tasks to avoid double-chime
        // EXCEPT when offline or unreachable — then fire immediately in browser!
        if (isOnline && serverReachable && task.id > 0) {
          continue;
        }
        offlineCache.markFiredLocally(key);

        const msg = formatReminderSpeech(lang, task.title, task.dueTime);
        setActiveAlarm({
          taskId: task.id,
          title: task.title,
          dueTime: task.dueTime,
          message: msg,
        });
        showToast(msg, 'alert');
        if (settings?.voiceEnabled ?? true) {
          speakAlertMessage(msg);
        } else {
          playChime(settings?.chimeType ?? 'bell', settings?.voiceVolume ?? 0.85);
        }
        if ((task.notifyBrowser ?? true) && (settings?.browserNotificationsEnabled ?? true)) {
          showBrowserNotification(t(lang, 'activeAlarmTitle'), msg);
        }
      }
    };

    const interval = window.setInterval(checkLocalReminders, 15_000);
    return () => window.clearInterval(interval);
  }, [authUser, tasks, settings, lang, isOnline, serverReachable, showToast, speakAlertMessage]);

  const queueMutation = (m: OfflineMutation) => {
    const q = offlineCache.enqueue(m);
    setPendingSync(q.length);
  };

  const handleSaveTask = async (data: TaskInput, editingId?: number) => {
    const nowIso = new Date().toISOString();
    try {
      if (!navigator.onLine) throw new Error('offline');
      if (editingId && editingId > 0) {
        await api.updateTask(editingId, data);
      } else {
        await api.createTask(data);
      }
      await refreshAll();
      showToast(editingId ? t(lang, 'toastTaskUpdated') : t(lang, 'toastTaskCreated'), 'ok');
    } catch {
      if (editingId) {
        const nextTasks = tasks.map((tk) =>
          tk.id === editingId ? { ...tk, ...data, updatedAt: nowIso } : tk
        );
        setTasks(nextTasks);
        offlineCache.saveTasks(nextTasks);
        rebuildLocalView(nextTasks, logs);
        queueMutation({ id: makeOfflineId(), kind: 'updateTask', taskId: editingId, payload: data });
      } else {
        const tempId = -Date.now();
        const localTask: TaskRecord = {
          id: tempId,
          title: data.title,
          description: data.description ?? '',
          category: data.category ?? 'Work',
          priority: data.priority ?? 'medium',
          status: 'pending',
          dueDate: data.dueDate,
          dueTime: data.dueTime,
          reminderMinutes: data.reminderMinutes ?? 5,
          recurrence: data.recurrence ?? 'none',
          voiceEnabled: data.voiceEnabled !== false,
          notifyBrowser: data.notifyBrowser !== false,
          notifyTelegram: Boolean(data.notifyTelegram),
          notifyEmail: Boolean(data.notifyEmail),
          notifiedAt: null,
          snoozedUntil: null,
          completedAt: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        const nextTasks = [localTask, ...tasks];
        setTasks(nextTasks);
        offlineCache.saveTasks(nextTasks);
        rebuildLocalView(nextTasks, logs);
        queueMutation({ id: makeOfflineId(), kind: 'createTask', payload: data, tempId });
      }
      showToast(t(lang, 'savedOffline'), 'alert');
    }
  };

  const handleQuickAdd = async (payload: QuickAddPayload) => {
    await handleSaveTask({
      title: payload.title,
      description: '',
      category: 'Work',
      priority: 'medium',
      dueDate: payload.dueDate || toLocalDateStr(new Date()),
      dueTime: payload.dueTime,
      reminderMinutes: settings?.defaultReminderMinutes ?? 5,
      recurrence: payload.recurrence,
      voiceEnabled: payload.voiceEnabled,
      notifyBrowser: true,
      notifyTelegram: payload.notifyTelegram,
      notifyEmail: payload.notifyEmail,
    });
  };

  const handleToggleComplete = async (id: number) => {
    try {
      if (!navigator.onLine || id < 0) throw new Error('offline');
      const result = await api.toggleCompleteTask(id);
      await refreshAll();
      if (result.spawnedTask) {
        showToast(
          lang === 'am'
            ? `ተግባሩ ተጠናቋል፤ ቀጣዩ (${result.spawnedTask.dueDate}) ተፈጥሯል።`
            : `Completed. Next recurring task scheduled for ${result.spawnedTask.dueDate}.`,
          'ok'
        );
      }
    } catch {
      const nowIso = new Date().toISOString();
      const target = tasks.find((tk) => tk.id === id);
      if (!target) return;
      const nextStatus = target.status === 'completed' ? 'pending' : 'completed';
      let nextTasks = tasks.map((tk) =>
        tk.id === id
          ? {
              ...tk,
              status: nextStatus as TaskRecord['status'],
              completedAt: nextStatus === 'completed' ? nowIso : null,
              updatedAt: nowIso,
            }
          : tk
      );
      if (nextStatus === 'completed' && target.recurrence !== 'none') {
        const nextDate = nextRecurrenceDateLocal(target.dueDate, target.recurrence);
        if (nextDate) {
          nextTasks = [
            {
              ...target,
              id: -Date.now() - 1,
              status: 'pending',
              dueDate: nextDate,
              notifiedAt: null,
              snoozedUntil: null,
              completedAt: null,
              createdAt: nowIso,
              updatedAt: nowIso,
            },
            ...nextTasks,
          ];
        }
      }
      setTasks(nextTasks);
      offlineCache.saveTasks(nextTasks);
      rebuildLocalView(nextTasks, logs);
      queueMutation({ id: makeOfflineId(), kind: 'toggleComplete', taskId: id });
      showToast(t(lang, 'savedOffline'), 'alert');
    }
  };

  const handleDeleteTask = async (id: number) => {
    try {
      if (!navigator.onLine || id < 0) throw new Error('offline');
      await api.deleteTask(id);
      await refreshAll();
      showToast(t(lang, 'toastTaskDeleted'), 'ok');
    } catch {
      const nextTasks = tasks.filter((tk) => tk.id !== id);
      setTasks(nextTasks);
      offlineCache.saveTasks(nextTasks);
      rebuildLocalView(nextTasks, logs);
      queueMutation({ id: makeOfflineId(), kind: 'deleteTask', taskId: id });
      showToast(t(lang, 'savedOffline'), 'alert');
    }
  };

  const handleSnooze = async (id: number, minutes: number) => {
    try {
      if (!navigator.onLine || id < 0) throw new Error('offline');
      await api.snoozeTask(id, minutes);
      await refreshAll();
      showToast(
        lang === 'am' ? `ለ${minutes} ደቂቃ ዘግይቷል።` : `Snoozed for ${minutes} minutes.`,
        'ok'
      );
    } catch {
      const snoozedUntil = new Date(Date.now() + minutes * 60_000).toISOString();
      const nextTasks = tasks.map((tk) => (tk.id === id ? { ...tk, snoozedUntil } : tk));
      setTasks(nextTasks);
      offlineCache.saveTasks(nextTasks);
      rebuildLocalView(nextTasks, logs);
      queueMutation({ id: makeOfflineId(), kind: 'snoozeTask', taskId: id, minutes });
      showToast(
        lang === 'am' ? `ለ${minutes} ደቂቃ ዘግይቷል (Offline)።` : `Snoozed ${minutes}m offline.`,
        'alert'
      );
    }
  };

  const handleSpeakTask = (task: TaskRecord) => {
    const text = formatReminderSpeech(lang, task.title, task.dueTime);
    speakAlertMessage(text);
  };

  const handleSendAlertNow = async (task: TaskRecord) => {
    if (!navigator.onLine) {
      handleSpeakTask(task);
      showBrowserNotification(t(lang, 'activeAlarmTitle'), formatReminderSpeech(lang, task.title, task.dueTime));
      showToast(t(lang, 'offlineBanner'), 'alert');
      return;
    }
    const channels: Array<'browser' | 'voice' | 'telegram' | 'email'> = [];
    if (task.notifyBrowser) channels.push('browser');
    if (task.voiceEnabled) channels.push('voice');
    if (task.notifyTelegram) channels.push('telegram');
    if (task.notifyEmail) channels.push('email');
    if (channels.length === 0) channels.push('browser', 'voice');

    const res = await api.sendTaskAlertNow(task.id, channels);
    await refreshAll();
    const failed = Object.entries(res.results).filter(([, r]) => !r.ok);
    if (failed.length > 0) {
      showToast(
        `${t(lang, 'toastPartialAlert')}: ${failed.map(([k, r]) => `${k}: ${r.detail}`).join(' · ')}`,
        'err'
      );
    } else {
      showToast(t(lang, 'toastAlertSent'), 'ok');
    }
  };

  const handleSaveSettings = async (
    patch: Partial<AppSettings> & {
      telegramBotToken?: string;
      clearTelegramBotToken?: boolean;
      smtpPass?: string;
      clearSmtpPass?: boolean;
    }
  ) => {
    if (patch.language) {
      setUiLang(patch.language);
      try {
        localStorage.setItem('adtrs_ui_lang', patch.language);
      } catch {
        // ignore storage errors
      }
      setSettings((prev) => (prev ? { ...prev, language: patch.language! } : prev));
    }
    const nextLang = patch.language ?? lang;
    try {
      if (!navigator.onLine) throw new Error('offline');
      const updated = await api.updateSettings(patch);
      setSettings(updated);
      offlineCache.saveSettings(updated);
      return updated;
    } catch {
      const merged = { ...(settings as AppSettings), ...patch } as AppSettings;
      setSettings(merged);
      offlineCache.saveSettings(merged);
      queueMutation({
        id: makeOfflineId(),
        kind: 'updateSettings',
        payload: patch as Record<string, unknown>,
      });
      showToast(t(nextLang, 'savedOffline'), 'alert');
      return merged;
    }
  };

  const telegramReady = Boolean(
    settings?.telegramEnabled && settings?.telegramBotTokenConfigured && settings?.telegramChatId
  );
  const emailReady = Boolean(
    settings?.emailEnabled && settings?.smtpHost && settings?.smtpUser && settings?.smtpPassConfigured
  );

  const navItems: Array<{ id: AppView; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: t(lang, 'navDashboard'), icon: LayoutDashboard },
    { id: 'tasks', label: t(lang, 'navTasks'), icon: CheckSquare },
    { id: 'calendar', label: t(lang, 'navCalendar'), icon: Calendar },
    { id: 'notepad', label: t(lang, 'navNotepad'), icon: FileText },
    { id: 'alerts', label: t(lang, 'navAlerts'), icon: Bell },
    { id: 'settings', label: t(lang, 'navSettings'), icon: Settings },
  ];

  const pageTitle =
    view === 'dashboard'
      ? t(lang, 'dashboardTitle')
      : view === 'tasks'
        ? t(lang, 'tasksTitle')
        : view === 'calendar'
          ? t(lang, 'calendarTitle')
          : view === 'notepad'
            ? t(lang, 'notepadTitle')
            : view === 'alerts'
              ? t(lang, 'alertsTitle')
              : t(lang, 'settingsTitle');

  const pageSubtitle =
    view === 'dashboard'
      ? t(lang, 'dashboardSubtitle')
      : view === 'tasks'
        ? t(lang, 'tasksSubtitle')
        : view === 'calendar'
          ? t(lang, 'calendarSubtitle')
          : view === 'notepad'
            ? t(lang, 'notepadSubtitle')
            : view === 'alerts'
              ? t(lang, 'alertsSubtitle')
              : t(lang, 'settingsSubtitle');

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex min-h-16 items-center justify-between gap-2 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
        <span className="text-sm font-bold leading-snug tracking-tight text-slate-900 dark:text-slate-50">
          {t(lang, 'brand')}
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800"
          aria-label={t(lang, 'close')}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 p-4" aria-label={t(lang, 'brand')}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setView(item.id);
                setMobileMenuOpen(false);
              }}
              className={`flex w-full items-center gap-3 whitespace-nowrap rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/50 dark:text-teal-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="space-y-2.5 border-t border-slate-200 p-4 dark:border-slate-800">
        {authUser && (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                {authUser.name}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {authUser.email}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleSignOut({ wipeCache: true })}
              className="shrink-0 rounded-md p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
              aria-label={t(lang, 'authSignOut')}
              title={t(lang, 'authSignOut')}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}

        <PWAInstallButton lang={lang} compact />

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (!settings) return;
              void handleSaveSettings({ language: lang === 'en' ? 'am' : 'en' });
            }}
            className="flex-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {t(lang, 'langSwitchLabel')}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!settings) return;
              void handleSaveSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
            }}
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label={t(lang, 'themeToggleLabel')}
            title={t(lang, 'themeToggleLabel')}
          >
            {settings?.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );

  if (!authUser) {
    return (
      <AuthScreen
        lang={uiLang}
        theme={uiTheme}
        notice={authNotice}
        onChangeLang={(next) => setUiLang(next)}
        onToggleTheme={() => setUiTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onAuthenticated={({ user, token }) => {
          setAuthToken(token);
          offlineCache.setActiveUser(user.id);
          setAuthNotice(null);
          setAuthUser(user);
        }}
      />
    );
  }

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:sticky lg:top-0 lg:block lg:h-screen dark:border-slate-800 dark:bg-slate-900">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact single-row top bar */}
        <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur sm:gap-3 sm:px-8 lg:h-16 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label={t(lang, 'openMenu')}
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-base dark:text-slate-100">
              {pageTitle}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div
              role="group"
              aria-label={lang === 'am' ? 'ቋንቋ' : 'Language'}
              className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
            >
              <button
                type="button"
                onClick={() => {
                  setUiLang('en');
                  if (settings && lang !== 'en') {
                    void handleSaveSettings({ language: 'en' });
                  }
                }}
                aria-pressed={lang === 'en'}
                className={`whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold transition-colors sm:px-2.5 ${
                  lang === 'en'
                    ? 'bg-white text-teal-800 shadow-sm dark:bg-slate-900 dark:text-teal-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <span className="sm:hidden">EN</span>
                <span className="hidden sm:inline">English</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUiLang('am');
                  if (settings && lang !== 'am') {
                    void handleSaveSettings({ language: 'am' });
                  }
                }}
                aria-pressed={lang === 'am'}
                className={`whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold transition-colors sm:px-2.5 ${
                  lang === 'am'
                    ? 'bg-white text-teal-800 shadow-sm dark:bg-slate-900 dark:text-teal-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <span className="sm:hidden">አማ</span>
                <span className="hidden sm:inline">አማርኛ</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setDefaultModalDate(null);
                setTaskModalOpen(true);
              }}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-teal-700 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 sm:px-4 sm:text-sm dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">{t(lang, 'newTask')}</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 pt-5 sm:px-8 sm:pt-7 lg:pb-8">
          {view !== 'dashboard' && (
            <p className="mb-5 text-sm text-slate-500 dark:text-slate-400">{pageSubtitle}</p>
          )}

          {/* Offline / Pending Sync Banner */}
          {(!isOnline || !serverReachable || pendingSync > 0) && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <WifiOff className="h-4 w-4 shrink-0" />
                <span>
                  {!isOnline || !serverReachable
                    ? t(lang, 'offlineBanner')
                    : `${pendingSync} ${t(lang, 'pendingSyncCount')}`}
                </span>
              </div>
              {isOnline && pendingSync > 0 && (
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => void flushOfflineQueue()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-60 dark:border-amber-800 dark:bg-slate-900 dark:text-amber-200"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  {t(lang, 'syncNow')}
                </button>
              )}
            </div>
          )}

          {/* Active Reminder Alarm Banner (Complete / Snooze / Replay Voice) */}
          {activeAlarm && (
            <div
              role="alert"
              className="mb-5 flex flex-col justify-between gap-3 rounded-xl border border-teal-300 bg-teal-50 p-4 sm:flex-row sm:items-center dark:border-teal-800 dark:bg-teal-950/50"
            >
              <div className="flex items-start gap-3">
                <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-teal-700 dark:text-teal-300" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-teal-800 dark:text-teal-300">
                    {t(lang, 'activeAlarmTitle')} ·{' '}
                    <span className="font-mono tabular-nums">{activeAlarm.dueTime}</span>
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                    {activeAlarm.message}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => speakAlertMessage(activeAlarm.message)}
                  className="inline-flex items-center gap-1 rounded-lg border border-teal-300 bg-white px-2.5 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-slate-900 dark:text-teal-300"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  {t(lang, 'replayVoice')}
                </button>
                {activeAlarm.taskId !== null && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        void handleSnooze(activeAlarm.taskId!, 10);
                        setActiveAlarm(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      {t(lang, 'snooze10')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void handleToggleComplete(activeAlarm.taskId!);
                        setActiveAlarm(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800 dark:bg-teal-600"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t(lang, 'markComplete')}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    setActiveAlarm(null);
                  }}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-teal-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-teal-900"
                  aria-label={t(lang, 'dismissAlarm')}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {view === 'dashboard' && (
            <DashboardView
              lang={lang}
              summary={dashboard}
              tasks={tasks}
              loading={loading}
              defaultTelegram={telegramReady}
              defaultEmail={emailReady}
              onQuickAdd={handleQuickAdd}
              onNewTask={() => {
                setEditingTask(null);
                setDefaultModalDate(null);
                setTaskModalOpen(true);
              }}
              onToggleComplete={handleToggleComplete}
              onSpeakTask={handleSpeakTask}
              onEditTask={(task) => {
                setEditingTask(task);
                setDefaultModalDate(null);
                setTaskModalOpen(true);
              }}
              onNavigate={setView}
            />
          )}

          {view === 'tasks' && (
            <TasksView
              lang={lang}
              tasks={tasks}
              onNewTask={() => {
                setEditingTask(null);
                setDefaultModalDate(null);
                setTaskModalOpen(true);
              }}
              onEditTask={(task) => {
                setEditingTask(task);
                setDefaultModalDate(null);
                setTaskModalOpen(true);
              }}
              onDeleteTask={handleDeleteTask}
              onToggleComplete={handleToggleComplete}
              onSnooze={handleSnooze}
              onSpeakTask={handleSpeakTask}
              onSendAlertNow={handleSendAlertNow}
            />
          )}

          {view === 'calendar' && (
            <CalendarView
              lang={lang}
              tasks={tasks}
              onToggleComplete={handleToggleComplete}
              onEditTask={(task) => {
                setEditingTask(task);
                setDefaultModalDate(null);
                setTaskModalOpen(true);
              }}
              onSpeakTask={handleSpeakTask}
              onAddTaskOnDate={(date) => {
                setEditingTask(null);
                setDefaultModalDate(date);
                setTaskModalOpen(true);
              }}
            />
          )}

          {view === 'notepad' && (
            <NotepadView
              lang={lang}
              notes={notes}
              tasks={tasks}
              onCreateNote={async () => {
                const payload = {
                  title: t(lang, 'untitledNote'),
                  content: '',
                };
                try {
                  if (!navigator.onLine) throw new Error('offline');
                  const created = await api.createNote(payload);
                  await refreshAll();
                  return created;
                } catch {
                  const nowIso = new Date().toISOString();
                  const tempId = -Date.now();
                  const localNote: NoteRecord = {
                    id: tempId,
                    title: payload.title,
                    content: '',
                    taskId: null,
                    taskTitle: null,
                    pinned: false,
                    createdAt: nowIso,
                    updatedAt: nowIso,
                  };
                  const next = [localNote, ...notes];
                  setNotes(next);
                  offlineCache.saveNotes(next);
                  queueMutation({ id: makeOfflineId(), kind: 'createNote', payload, tempId });
                  showToast(t(lang, 'savedOffline'), 'alert');
                  return localNote;
                }
              }}
              onUpdateNote={async (id, patch) => {
                try {
                  if (!navigator.onLine || id < 0) throw new Error('offline');
                  await api.updateNote(id, patch);
                  await refreshAll();
                } catch {
                  const next = notes.map((n) =>
                    n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
                  );
                  setNotes(next);
                  offlineCache.saveNotes(next);
                  queueMutation({ id: makeOfflineId(), kind: 'updateNote', noteId: id, payload: patch });
                }
              }}
              onDeleteNote={async (id) => {
                try {
                  if (!navigator.onLine || id < 0) throw new Error('offline');
                  await api.deleteNote(id);
                  await refreshAll();
                } catch {
                  const next = notes.filter((n) => n.id !== id);
                  setNotes(next);
                  offlineCache.saveNotes(next);
                  queueMutation({ id: makeOfflineId(), kind: 'deleteNote', noteId: id });
                }
              }}
              onReadAloud={(text) => {
                speakText(text, {
                  voiceName: settings?.voiceName,
                  rate: settings?.voiceRate ?? 1,
                  volume: settings?.voiceVolume ?? 0.9,
                  lang,
                  gender: settings?.voiceGender ?? 'female',
                  onStart: () => setIsSpeaking(true),
                  onEnd: () => setIsSpeaking(false),
                });
              }}
              onStopSpeech={() => {
                stopSpeech();
                setIsSpeaking(false);
              }}
              isSpeaking={isSpeaking}
            />
          )}

          {view === 'alerts' && (
            <AlertsView
              lang={lang}
              logs={logs}
              permission={permission}
              isSpeaking={isSpeaking}
              onRequestPermission={async () => {
                const next = await requestBrowserNotificationPermission();
                setPermission(next);
              }}
              onTestVoice={async () => {
                const phrase =
                  lang === 'am'
                    ? 'ሰላም፣ የአማርኛ የድምፅ ማሳሰቢያዎ በትክክል እየሠራ ነው።'
                    : 'Hello, your English voice reminder alert is working properly.';
                speakAlertMessage(phrase);
                if (navigator.onLine) {
                  await api.logTestNotification('voice', phrase).catch(() => null);
                  await refreshAll();
                }
              }}
              onStopSpeech={() => {
                stopSpeech();
                setIsSpeaking(false);
              }}
              onTestChime={() => {
                playChime(settings?.chimeType ?? 'bell', settings?.voiceVolume ?? 0.8);
              }}
              onTestBrowser={async () => {
                const body =
                  lang === 'am'
                    ? 'የብራውዘር ማሳወቂያዎ በትክክል እየሠራ ነው።'
                    : 'Your browser notification is working properly.';
                let perm = permission;
                if (perm === 'default') {
                  perm = await requestBrowserNotificationPermission();
                  setPermission(perm);
                }
                const shown = showBrowserNotification(t(lang, 'brand'), body);
                if (navigator.onLine) {
                  await api.logTestNotification('browser', body).catch(() => null);
                  await refreshAll();
                }
                showToast(shown ? body : t(lang, 'toastBrowserBlocked'), shown ? 'ok' : 'err');
              }}
              onClearLogs={async () => {
                if (navigator.onLine) {
                  await api.clearNotifications();
                  await refreshAll();
                } else {
                  setLogs([]);
                  offlineCache.saveLogs([]);
                }
              }}
            />
          )}

          {view === 'settings' && settings && (
            <SettingsView
              settings={settings}
              onSave={handleSaveSettings}
              onRefreshAll={refreshAll}
              onNotifyToast={(msg, kind) => showToast(msg, kind)}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label={t(lang, 'brand')}
        className="fixed inset-x-0 bottom-0 z-30 flex h-14 items-center justify-around border-t border-slate-200 bg-white/95 px-1 backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-900/95"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-medium transition-colors ${
                active
                  ? 'text-teal-700 dark:text-teal-300'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="max-w-full truncate px-0.5">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Create/Edit Task Modal */}
      <TaskModal
        open={taskModalOpen}
        lang={lang}
        defaultReminderMinutes={settings?.defaultReminderMinutes ?? 5}
        defaultDate={defaultModalDate}
        defaultTelegram={telegramReady}
        defaultEmail={emailReady}
        editingTask={editingTask}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
          setDefaultModalDate(null);
        }}
        onSubmit={handleSaveTask}
        onPreviewVoice={speakAlertMessage}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-16 left-4 right-4 z-50 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg sm:left-auto sm:right-5 sm:max-w-sm lg:bottom-5 ${
            toast.kind === 'err'
              ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200'
              : toast.kind === 'alert'
                ? 'border-teal-300 bg-teal-50 text-teal-900 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-100'
                : 'border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
