import type {
  AppSettings,
  AuthUser,
  DashboardSummary,
  LanguageCode,
  NoteRecord,
  NotificationChannel,
  NotificationLogRecord,
  TaskInput,
  TaskRecord,
} from '../types';

// Keep the session token strictly in JS memory (never stored in localStorage/sessionStorage)
let inMemoryToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthHeaders(): Record<string, string> {
  return inMemoryToken ? { Authorization: `Bearer ${inMemoryToken}` } : {};
}

export function onUnauthorized(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

async function request<T>(
  url: string,
  options?: RequestInit,
  opts?: { skipAuthHandler?: boolean }
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
      ...(options?.headers ?? {}),
    },
  });

  if (response.status === 401 && !opts?.skipAuthHandler && unauthorizedHandler) {
    unauthorizedHandler();
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
      message?: string;
    } | null;
    throw new Error(payload?.error || payload?.message || `Request failed (${response.status})`);
  }

  return (await response.json()) as T;
}

export const api = {
  // Auth
  register: (payload: { name: string; email: string; password: string; language?: LanguageCode }) =>
    request<{ user: AuthUser; token: string; expiresAt: string }>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(payload) },
      { skipAuthHandler: true }
    ),
  login: (payload: { email: string; password: string }) =>
    request<{ user: AuthUser; token: string; expiresAt: string }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
      { skipAuthHandler: true }
    ),
  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, { skipAuthHandler: true }),
  me: () => request<{ user: AuthUser }>('/api/auth/me', undefined, { skipAuthHandler: true }),
  getSseTicket: () => request<{ ticket: string }>('/api/auth/sse-ticket', { method: 'POST' }),

  // Data
  getDashboard: () => request<DashboardSummary>('/api/dashboard'),

  getTasks: () => request<TaskRecord[]>('/api/tasks'),
  createTask: (data: TaskInput) =>
    request<TaskRecord>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateTask: (id: number, data: Partial<TaskInput> & { status?: 'pending' | 'completed' }) =>
    request<TaskRecord>(`/api/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteTask: (id: number) =>
    request<{ ok: boolean }>(`/api/tasks/${id}`, { method: 'DELETE' }),
  toggleCompleteTask: (id: number) =>
    request<{ task: TaskRecord; spawnedTask: TaskRecord | null }>(`/api/tasks/${id}/complete`, {
      method: 'POST',
    }),
  snoozeTask: (id: number, minutes: number) =>
    request<TaskRecord>(`/api/tasks/${id}/snooze`, {
      method: 'POST',
      body: JSON.stringify({ minutes }),
    }),
  sendTaskAlertNow: (id: number, channels?: NotificationChannel[]) =>
    request<{ ok: boolean; results: Record<string, { ok: boolean; detail: string }> }>(
      `/api/tasks/${id}/notify`,
      {
        method: 'POST',
        body: JSON.stringify(channels ? { channels } : {}),
      }
    ),
  clearCompletedTasks: () =>
    request<{ removed: number }>('/api/tasks/completed/clear', { method: 'DELETE' }),

  getNotes: () => request<NoteRecord[]>('/api/notes'),
  createNote: (data: { title: string; content?: string; taskId?: number | null; pinned?: boolean }) =>
    request<NoteRecord>('/api/notes', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateNote: (
    id: number,
    data: { title?: string; content?: string; taskId?: number | null; pinned?: boolean }
  ) =>
    request<NoteRecord>(`/api/notes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteNote: (id: number) =>
    request<{ ok: boolean }>(`/api/notes/${id}`, { method: 'DELETE' }),

  getNotifications: (limit = 150) =>
    request<NotificationLogRecord[]>(`/api/notifications?limit=${limit}`),
  clearNotifications: () => request<{ ok: boolean }>('/api/notifications/clear', { method: 'POST' }),
  logTestNotification: (channel: 'browser' | 'voice', message: string) =>
    request<NotificationLogRecord>('/api/notifications/log-test', {
      method: 'POST',
      body: JSON.stringify({ channel, message }),
    }),

  getSettings: () => request<AppSettings>('/api/settings'),
  updateSettings: (
    patch: Partial<AppSettings> & {
      telegramBotToken?: string;
      clearTelegramBotToken?: boolean;
      smtpPass?: string;
      clearSmtpPass?: boolean;
    }
  ) =>
    request<AppSettings>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  testTelegram: (payload?: { botToken?: string; chatId?: string }) =>
    request<{ ok: boolean; message: string; error?: string }>('/api/telegram/test', {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    }),
  findTelegramChatIds: (botToken?: string) =>
    request<{
      ok: boolean;
      chats: Array<{ chatId: string; label: string; sample: string }>;
      message: string;
    }>('/api/telegram/find-chat-id', {
      method: 'POST',
      body: JSON.stringify(botToken ? { botToken } : {}),
    }),
  testEmail: (payload?: {
    smtpHost?: string;
    smtpPort?: number;
    smtpSecure?: boolean;
    smtpUser?: string;
    smtpPass?: string;
    smtpFrom?: string;
    emailRecipient?: string;
  }) =>
    request<{ ok: boolean; message: string; error?: string }>('/api/email/test', {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    }),

  exportBackupBlob: async (): Promise<Blob> => {
    const response = await fetch('/api/backup/export', {
      headers: getAuthHeaders(),
    });
    if (response.status === 401 && unauthorizedHandler) {
      unauthorizedHandler();
    }
    if (!response.ok) {
      throw new Error(`Export failed (${response.status})`);
    }
    return response.blob();
  },
  importBackup: (payload: unknown) =>
    request<{ importedTasks: number; importedNotes: number }>('/api/backup/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
