export type Priority = 'low' | 'medium' | 'high';
export type TaskStatus = 'pending' | 'completed';
export type Recurrence = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';
export type NotificationChannel = 'browser' | 'voice' | 'telegram' | 'email';
export type NotificationDeliveryStatus = 'sent' | 'queued' | 'failed' | 'skipped';
export type LanguageCode = 'en' | 'am';
export type ThemeMode = 'light' | 'dark';
export type ChimeType = 'bell' | 'chime' | 'pulse' | 'none';

export interface TaskRecord {
  id: number;
  title: string;
  description: string;
  category: string;
  priority: Priority;
  status: TaskStatus;
  dueDate: string; // YYYY-MM-DD
  dueTime: string; // HH:mm
  reminderMinutes: number;
  recurrence: Recurrence;
  voiceEnabled: boolean;
  notifyBrowser: boolean;
  notifyTelegram: boolean;
  notifyEmail: boolean;
  notifiedAt: string | null;
  snoozedUntil: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NoteRecord {
  id: number;
  title: string;
  content: string;
  taskId: number | null;
  taskTitle: string | null;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationLogRecord {
  id: number;
  taskId: number | null;
  taskTitle: string;
  channel: NotificationChannel;
  status: NotificationDeliveryStatus;
  message: string;
  errorDetail: string | null;
  createdAt: string;
}

export interface AppSettingsRaw {
  language: LanguageCode;
  theme: ThemeMode;
  defaultReminderMinutes: number;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  voiceEnabled: boolean;
  voiceGender: 'female' | 'male';
  voiceName: string;
  voiceRate: number;
  voiceVolume: number;
  chimeType: ChimeType;
  browserNotificationsEnabled: boolean;
  telegramEnabled: boolean;
  telegramBotToken: string;
  telegramChatId: string;
  emailEnabled: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  smtpFrom: string;
  emailRecipient: string;
}

export interface AppSettingsPublic extends Omit<AppSettingsRaw, 'telegramBotToken' | 'smtpPass'> {
  telegramBotTokenConfigured: boolean;
  telegramBotTokenMask: string;
  smtpPassConfigured: boolean;
  sharedTelegramAvailable: boolean;
  sharedEmailAvailable: boolean;
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  createdAt: string;
}

export interface LiveAlertEvent {
  id: string;
  userId?: number;
  taskId: number;
  title: string;
  dueDate: string;
  dueTime: string;
  priority: Priority;
  category: string;
  voiceEnabled: boolean;
  notifyBrowser: boolean;
  message: string;
  triggeredAt: string;
}
