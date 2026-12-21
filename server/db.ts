import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import initSqlJs, { type Database, type SqlValue } from 'sql.js';
import type {
  AppSettingsPublic,
  AppSettingsRaw,
  AuthUser,
  LanguageCode,
  NoteRecord,
  NotificationChannel,
  NotificationDeliveryStatus,
  NotificationLogRecord,
  Priority,
  Recurrence,
  TaskRecord,
  TaskStatus,
} from './types.ts';

const DB_DIR = path.resolve(process.cwd(), 'database');
const DB_FILE = path.join(DB_DIR, 'daily_task.db');

export const OWNER_EMAIL = 'adisuoche01@gmail.com';
export const OWNER_TELEGRAM_CHAT_ID = '6818147683';
const SESSION_TTL_MS = 30 * 24 * 60 * 60_000;

let dbInstance: Database | null = null;

function todayDateString(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function persistDb(): void {
  if (!dbInstance) return;
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  const binary = dbInstance.export();
  const tmpPath = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpPath, Buffer.from(binary));
  fs.renameSync(tmpPath, DB_FILE);
}

function queryAll(sql: string, params: SqlValue[] = []): Record<string, SqlValue>[] {
  const db = getDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows: Record<string, SqlValue>[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    return rows;
  } finally {
    stmt.free();
  }
}

function queryOne(sql: string, params: SqlValue[] = []): Record<string, SqlValue> | null {
  const rows = queryAll(sql, params);
  return rows[0] ?? null;
}

function runWrite(sql: string, params: SqlValue[] = []): number {
  const db = getDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    stmt.step();
  } finally {
    stmt.free();
  }
  const lastIdRow = queryOne('SELECT last_insert_rowid() AS id');
  persistDb();
  return Number(lastIdRow?.id ?? 0);
}

export function getDb(): Database {
  if (!dbInstance) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return dbInstance;
}

function hasColumn(table: string, column: string): boolean {
  const rows = queryAll(`PRAGMA table_info(${table})`);
  return rows.some((row) => String(row.name) === column);
}

// Per-user clean defaults (never embed host secrets or another user's IDs)
const DEFAULT_USER_SETTINGS: AppSettingsRaw = {
  language: 'en',
  theme: 'light',
  defaultReminderMinutes: 5,
  quietHoursEnabled: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  voiceEnabled: true,
  voiceGender: 'female',
  voiceName: '',
  voiceRate: 1.0,
  voiceVolume: 0.9,
  chimeType: 'bell',
  browserNotificationsEnabled: true,
  telegramEnabled: false,
  telegramBotToken: '',
  telegramChatId: '',
  emailEnabled: false,
  smtpHost: '',
  smtpPort: 587,
  smtpSecure: false,
  smtpUser: '',
  smtpPass: '',
  smtpFrom: '',
  emailRecipient: '',
};

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const actual = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function mapUser(row: Record<string, SqlValue>): AuthUser {
  return {
    id: Number(row.id),
    name: String(row.name ?? ''),
    email: String(row.email ?? ''),
    createdAt: String(row.created_at ?? ''),
  };
}

function mapTask(row: Record<string, SqlValue>): TaskRecord {
  return {
    id: Number(row.id),
    title: String(row.title ?? ''),
    description: String(row.description ?? ''),
    category: String(row.category ?? 'General'),
    priority: (row.priority as Priority) ?? 'medium',
    status: (row.status as TaskStatus) ?? 'pending',
    dueDate: String(row.due_date ?? todayDateString()),
    dueTime: String(row.due_time ?? '09:00'),
    reminderMinutes: Number(row.reminder_minutes ?? 5),
    recurrence: (row.recurrence as Recurrence) ?? 'none',
    voiceEnabled: Boolean(Number(row.voice_enabled ?? 1)),
    notifyBrowser: Boolean(Number(row.notify_browser ?? 1)),
    notifyTelegram: Boolean(Number(row.notify_telegram ?? 0)),
    notifyEmail: Boolean(Number(row.notify_email ?? 0)),
    notifiedAt: row.notified_at ? String(row.notified_at) : null,
    snoozedUntil: row.snoozed_until ? String(row.snoozed_until) : null,
    completedAt: row.completed_at ? String(row.completed_at) : null,
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? ''),
  };
}

function mapNote(row: Record<string, SqlValue>): NoteRecord {
  return {
    id: Number(row.id),
    title: String(row.title ?? ''),
    content: String(row.content ?? ''),
    taskId: row.task_id !== null && row.task_id !== undefined ? Number(row.task_id) : null,
    taskTitle: row.task_title ? String(row.task_title) : null,
    pinned: Boolean(Number(row.pinned ?? 0)),
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? ''),
  };
}

function mapNotification(row: Record<string, SqlValue>): NotificationLogRecord {
  return {
    id: Number(row.id),
    taskId: row.task_id !== null && row.task_id !== undefined ? Number(row.task_id) : null,
    taskTitle: String(row.task_title ?? ''),
    channel: (row.channel as NotificationChannel) ?? 'browser',
    status: (row.status as NotificationDeliveryStatus) ?? 'sent',
    message: String(row.message ?? ''),
    errorDetail: row.error_detail ? String(row.error_detail) : null,
    createdAt: String(row.created_at ?? ''),
  };
}

export async function initDatabase(): Promise<void> {
  const SQL = await initSqlJs();
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_FILE)) {
    const fileBuffer = fs.readFileSync(DB_FILE);
    dbInstance = new SQL.Database(fileBuffer);
  } else {
    dbInstance = new SQL.Database();
  }

  dbInstance.run(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      PRIMARY KEY (user_id, key)
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Work',
      priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
      due_date TEXT NOT NULL,
      due_time TEXT NOT NULL,
      reminder_minutes INTEGER NOT NULL DEFAULT 5,
      recurrence TEXT NOT NULL DEFAULT 'none' CHECK (recurrence IN ('none', 'daily', 'weekdays', 'weekly', 'monthly')),
      voice_enabled INTEGER NOT NULL DEFAULT 1,
      notify_browser INTEGER NOT NULL DEFAULT 1,
      notify_telegram INTEGER NOT NULL DEFAULT 0,
      notify_email INTEGER NOT NULL DEFAULT 0,
      notified_at TEXT,
      snoozed_until TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
      pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
      task_title TEXT NOT NULL,
      channel TEXT NOT NULL CHECK (channel IN ('browser', 'voice', 'telegram', 'email')),
      status TEXT NOT NULL CHECK (status IN ('sent', 'queued', 'failed', 'skipped')),
      message TEXT NOT NULL,
      error_detail TEXT,
      created_at TEXT NOT NULL
    );
  `);

  // Idempotent column migrations for existing databases created before multi-user login
  if (!hasColumn('tasks', 'user_id')) {
    dbInstance.run('ALTER TABLE tasks ADD COLUMN user_id INTEGER;');
  }
  if (!hasColumn('notes', 'user_id')) {
    dbInstance.run('ALTER TABLE notes ADD COLUMN user_id INTEGER;');
  }
  if (!hasColumn('notifications_log', 'user_id')) {
    dbInstance.run('ALTER TABLE notifications_log ADD COLUMN user_id INTEGER;');
  }

  dbInstance.run(`
    CREATE INDEX IF NOT EXISTS idx_tasks_due ON tasks(due_date, due_time);
    CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
    CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id);
    CREATE INDEX IF NOT EXISTS idx_notes_user ON notes(user_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications_log(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications_log(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  `);

  // Purge any expired sessions on boot
  runWrite('DELETE FROM sessions WHERE expires_at <= ?', [new Date().toISOString()]);

  // Real-data-only policy: do NOT seed sample/demo tasks or notes.
  // Also purge any unassigned legacy rows when no users have claimed them yet.
  persistDb();
}

// ---------- AUTH & USERS ----------

export function findUserByEmail(email: string): (AuthUser & { passwordHash: string }) | null {
  const row = queryOne('SELECT * FROM users WHERE email = ?', [normalizeEmail(email)]);
  if (!row) return null;
  return {
    ...mapUser(row),
    passwordHash: String(row.password_hash ?? ''),
  };
}

export function findUserById(id: number): AuthUser | null {
  const row = queryOne('SELECT id, name, email, created_at FROM users WHERE id = ?', [id]);
  return row ? mapUser(row) : null;
}

function seedUserSettings(userId: number, email: string, preferredLanguage: LanguageCode): void {
  const isOwner = normalizeEmail(email) === OWNER_EMAIL;
  const defaults: AppSettingsRaw = {
    ...DEFAULT_USER_SETTINGS,
    language: preferredLanguage,
    emailEnabled: true,
    emailRecipient: isOwner ? OWNER_EMAIL : email,
    telegramEnabled: isOwner,
    telegramChatId: isOwner ? OWNER_TELEGRAM_CHAT_ID : '',
  };

  for (const [key, value] of Object.entries(defaults)) {
    runWrite(
      'INSERT INTO user_settings (user_id, key, value) VALUES (?, ?, ?) ON CONFLICT(user_id, key) DO NOTHING',
      [userId, key, JSON.stringify(value)]
    );
  }
}

function claimLegacyDataForOwner(ownerUserId: number): void {
  // Transfer pre-login tasks, notes, and logs to the owner account
  runWrite('UPDATE tasks SET user_id = ? WHERE user_id IS NULL', [ownerUserId]);
  runWrite('UPDATE notes SET user_id = ? WHERE user_id IS NULL', [ownerUserId]);
  runWrite('UPDATE notifications_log SET user_id = ? WHERE user_id IS NULL', [ownerUserId]);

  // Carry over legacy personal appearance/voice preferences if present
  const legacyRows = queryAll('SELECT key, value FROM settings');
  const carryKeys = new Set([
    'language',
    'theme',
    'defaultReminderMinutes',
    'quietHoursEnabled',
    'quietHoursStart',
    'quietHoursEnd',
    'voiceEnabled',
    'voiceGender',
    'voiceName',
    'voiceRate',
    'voiceVolume',
    'chimeType',
    'browserNotificationsEnabled',
  ]);
  for (const row of legacyRows) {
    const key = String(row.key);
    if (!carryKeys.has(key)) continue;
    runWrite(
      'INSERT INTO user_settings (user_id, key, value) VALUES (?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value',
      [ownerUserId, key, String(row.value)]
    );
  }

  // Ensure owner's personal contact destinations are always pre-filled
  runWrite(
    'INSERT INTO user_settings (user_id, key, value) VALUES (?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value',
    [ownerUserId, 'emailEnabled', JSON.stringify(true)]
  );
  runWrite(
    'INSERT INTO user_settings (user_id, key, value) VALUES (?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value',
    [ownerUserId, 'emailRecipient', JSON.stringify(OWNER_EMAIL)]
  );
  runWrite(
    'INSERT INTO user_settings (user_id, key, value) VALUES (?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value',
    [ownerUserId, 'telegramEnabled', JSON.stringify(true)]
  );
  runWrite(
    'INSERT INTO user_settings (user_id, key, value) VALUES (?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value',
    [ownerUserId, 'telegramChatId', JSON.stringify(OWNER_TELEGRAM_CHAT_ID)]
  );
}

export function createUser(input: {
  name: string;
  email: string;
  password: string;
  language?: LanguageCode;
}): AuthUser {
  const cleanEmail = normalizeEmail(input.email);
  const existing = findUserByEmail(cleanEmail);
  if (existing) {
    throw new Error('EMAIL_EXISTS');
  }

  const nowIso = new Date().toISOString();
  const passwordHash = hashPassword(input.password);
  const userId = runWrite(
    'INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)',
    [input.name.trim(), cleanEmail, passwordHash, nowIso]
  );

  seedUserSettings(userId, cleanEmail, input.language ?? 'en');
  if (cleanEmail === OWNER_EMAIL) {
    claimLegacyDataForOwner(userId);
  }

  return findUserById(userId)!;
}

export function createSession(userId: number): { token: string; expiresAt: string } {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(token);
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();

  runWrite(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
    [tokenHash, userId, expiresAt, nowIso]
  );
  return { token, expiresAt };
}

export function getUserBySessionToken(token: string): AuthUser | null {
  if (!token || token.length < 32) return null;
  const tokenHash = hashSessionToken(token);
  const row = queryOne(
    `SELECT u.id, u.name, u.email, u.created_at, s.expires_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`,
    [tokenHash]
  );
  if (!row) return null;
  const expiresAt = String(row.expires_at ?? '');
  if (!expiresAt || expiresAt <= new Date().toISOString()) {
    runWrite('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
    return null;
  }
  return mapUser(row);
}

export function deleteSession(token: string): void {
  if (!token) return;
  const tokenHash = hashSessionToken(token);
  runWrite('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
}

export function deleteAllSessionsForUser(userId: number): void {
  runWrite('DELETE FROM sessions WHERE user_id = ?', [userId]);
}

// ---------- TASKS (STRICTLY USER-SCOPED) ----------

export function listTasks(userId: number): TaskRecord[] {
  const rows = queryAll(
    'SELECT * FROM tasks WHERE user_id = ? ORDER BY status ASC, due_date ASC, due_time ASC, id DESC',
    [userId]
  );
  return rows.map(mapTask);
}

export function listAllPendingTasksForScheduler(): Array<{ task: TaskRecord; userId: number }> {
  const rows = queryAll(
    `SELECT * FROM tasks
     WHERE status = 'pending' AND notified_at IS NULL AND user_id IS NOT NULL
     ORDER BY due_date ASC, due_time ASC, id ASC`
  );
  return rows.map((row) => ({
    task: mapTask(row),
    userId: Number(row.user_id),
  }));
}

export function getTaskById(id: number, userId: number): TaskRecord | null {
  const row = queryOne('SELECT * FROM tasks WHERE id = ? AND user_id = ?', [id, userId]);
  return row ? mapTask(row) : null;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  category?: string;
  priority?: Priority;
  dueDate: string;
  dueTime: string;
  reminderMinutes?: number;
  recurrence?: Recurrence;
  voiceEnabled?: boolean;
  notifyBrowser?: boolean;
  notifyTelegram?: boolean;
  notifyEmail?: boolean;
}

export function createTask(input: CreateTaskInput, userId: number): TaskRecord {
  const nowIso = new Date().toISOString();
  const id = runWrite(
    `INSERT INTO tasks (
      user_id, title, description, category, priority, status,
      due_date, due_time, reminder_minutes, recurrence,
      voice_enabled, notify_browser, notify_telegram, notify_email,
      notified_at, snoozed_until, completed_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?, ?)`,
    [
      userId,
      input.title.trim(),
      (input.description ?? '').trim(),
      (input.category ?? 'Work').trim() || 'Work',
      input.priority ?? 'medium',
      input.dueDate,
      input.dueTime,
      input.reminderMinutes ?? 5,
      input.recurrence ?? 'none',
      input.voiceEnabled === false ? 0 : 1,
      input.notifyBrowser === false ? 0 : 1,
      input.notifyTelegram ? 1 : 0,
      input.notifyEmail ? 1 : 0,
      nowIso,
      nowIso,
    ]
  );
  return getTaskById(id, userId)!;
}

export interface UpdateTaskInput extends Partial<CreateTaskInput> {
  status?: TaskStatus;
  notifiedAt?: string | null;
  snoozedUntil?: string | null;
  completedAt?: string | null;
}

export function updateTask(id: number, input: UpdateTaskInput, userId: number): TaskRecord | null {
  const existing = getTaskById(id, userId);
  if (!existing) return null;

  const scheduleChanged =
    (input.dueDate !== undefined && input.dueDate !== existing.dueDate) ||
    (input.dueTime !== undefined && input.dueTime !== existing.dueTime) ||
    (input.reminderMinutes !== undefined && input.reminderMinutes !== existing.reminderMinutes);

  const nowIso = new Date().toISOString();
  const nextStatus = input.status ?? existing.status;
  const nextCompletedAt =
    input.completedAt !== undefined
      ? input.completedAt
      : nextStatus === 'completed' && !existing.completedAt
        ? nowIso
        : nextStatus === 'pending'
          ? null
          : existing.completedAt;

  const nextNotifiedAt =
    input.notifiedAt !== undefined ? input.notifiedAt : scheduleChanged ? null : existing.notifiedAt;
  const nextSnoozedUntil =
    input.snoozedUntil !== undefined
      ? input.snoozedUntil
      : scheduleChanged
        ? null
        : existing.snoozedUntil;

  runWrite(
    `UPDATE tasks SET
      title = ?, description = ?, category = ?, priority = ?, status = ?,
      due_date = ?, due_time = ?, reminder_minutes = ?, recurrence = ?,
      voice_enabled = ?, notify_browser = ?, notify_telegram = ?, notify_email = ?,
      notified_at = ?, snoozed_until = ?, completed_at = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`,
    [
      input.title !== undefined ? input.title.trim() : existing.title,
      input.description !== undefined ? input.description.trim() : existing.description,
      input.category !== undefined ? input.category.trim() || 'Work' : existing.category,
      input.priority ?? existing.priority,
      nextStatus,
      input.dueDate ?? existing.dueDate,
      input.dueTime ?? existing.dueTime,
      input.reminderMinutes ?? existing.reminderMinutes,
      input.recurrence ?? existing.recurrence,
      (input.voiceEnabled ?? existing.voiceEnabled) ? 1 : 0,
      (input.notifyBrowser ?? existing.notifyBrowser) ? 1 : 0,
      (input.notifyTelegram ?? existing.notifyTelegram) ? 1 : 0,
      (input.notifyEmail ?? existing.notifyEmail) ? 1 : 0,
      nextNotifiedAt,
      nextSnoozedUntil,
      nextCompletedAt,
      nowIso,
      id,
      userId,
    ]
  );

  return getTaskById(id, userId);
}

export function deleteTask(id: number, userId: number): boolean {
  const existing = getTaskById(id, userId);
  if (!existing) return false;
  runWrite('DELETE FROM tasks WHERE id = ? AND user_id = ?', [id, userId]);
  return true;
}

export function clearCompletedTasks(userId: number): number {
  const row = queryOne(
    "SELECT COUNT(*) AS count FROM tasks WHERE user_id = ? AND status = 'completed'",
    [userId]
  );
  const count = Number(row?.count ?? 0);
  if (count > 0) {
    runWrite("DELETE FROM tasks WHERE user_id = ? AND status = 'completed'", [userId]);
  }
  return count;
}

// Compute next due date for recurring tasks
export function nextRecurrenceDate(dueDate: string, recurrence: Recurrence): string | null {
  if (recurrence === 'none') return null;
  const [y, m, d] = dueDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return null;

  if (recurrence === 'daily') {
    dt.setDate(dt.getDate() + 1);
  } else if (recurrence === 'weekdays') {
    do {
      dt.setDate(dt.getDate() + 1);
    } while (dt.getDay() === 0 || dt.getDay() === 6);
  } else if (recurrence === 'weekly') {
    dt.setDate(dt.getDate() + 7);
  } else if (recurrence === 'monthly') {
    dt.setMonth(dt.getMonth() + 1);
  }

  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

// ---------- NOTES (STRICTLY USER-SCOPED) ----------

export function listNotes(userId: number): NoteRecord[] {
  const rows = queryAll(
    `SELECT n.*, t.title AS task_title
     FROM notes n
     LEFT JOIN tasks t ON n.task_id = t.id AND t.user_id = n.user_id
     WHERE n.user_id = ?
     ORDER BY n.pinned DESC, n.updated_at DESC, n.id DESC`,
    [userId]
  );
  return rows.map(mapNote);
}

export function getNoteById(id: number, userId: number): NoteRecord | null {
  const row = queryOne(
    `SELECT n.*, t.title AS task_title
     FROM notes n
     LEFT JOIN tasks t ON n.task_id = t.id AND t.user_id = n.user_id
     WHERE n.id = ? AND n.user_id = ?`,
    [id, userId]
  );
  return row ? mapNote(row) : null;
}

export function createNote(
  input: {
    title: string;
    content?: string;
    taskId?: number | null;
    pinned?: boolean;
  },
  userId: number
): NoteRecord {
  const nowIso = new Date().toISOString();
  const id = runWrite(
    'INSERT INTO notes (user_id, title, content, task_id, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [
      userId,
      input.title.trim() || 'Untitled Note',
      input.content ?? '',
      input.taskId ?? null,
      input.pinned ? 1 : 0,
      nowIso,
      nowIso,
    ]
  );
  return getNoteById(id, userId)!;
}

export function updateNote(
  id: number,
  input: { title?: string; content?: string; taskId?: number | null; pinned?: boolean },
  userId: number
): NoteRecord | null {
  const existing = getNoteById(id, userId);
  if (!existing) return null;
  const nowIso = new Date().toISOString();
  runWrite(
    'UPDATE notes SET title = ?, content = ?, task_id = ?, pinned = ?, updated_at = ? WHERE id = ? AND user_id = ?',
    [
      input.title !== undefined ? input.title.trim() || 'Untitled Note' : existing.title,
      input.content !== undefined ? input.content : existing.content,
      input.taskId !== undefined ? input.taskId : existing.taskId,
      input.pinned !== undefined ? (input.pinned ? 1 : 0) : existing.pinned ? 1 : 0,
      nowIso,
      id,
      userId,
    ]
  );
  return getNoteById(id, userId);
}

export function deleteNote(id: number, userId: number): boolean {
  const existing = getNoteById(id, userId);
  if (!existing) return false;
  runWrite('DELETE FROM notes WHERE id = ? AND user_id = ?', [id, userId]);
  return true;
}

// ---------- NOTIFICATIONS LOG (STRICTLY USER-SCOPED) ----------

export function listNotifications(limit = 100, userId: number): NotificationLogRecord[] {
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
  const rows = queryAll(
    'SELECT * FROM notifications_log WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ?',
    [userId, safeLimit]
  );
  return rows.map(mapNotification);
}

export function addNotificationLog(
  entry: {
    taskId: number | null;
    taskTitle: string;
    channel: NotificationChannel;
    status: NotificationDeliveryStatus;
    message: string;
    errorDetail?: string | null;
  },
  userId: number
): NotificationLogRecord {
  const nowIso = new Date().toISOString();
  const id = runWrite(
    `INSERT INTO notifications_log (user_id, task_id, task_title, channel, status, message, error_detail, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      entry.taskId,
      entry.taskTitle,
      entry.channel,
      entry.status,
      entry.message,
      entry.errorDetail ?? null,
      nowIso,
    ]
  );
  const row = queryOne('SELECT * FROM notifications_log WHERE id = ? AND user_id = ?', [id, userId]);
  return mapNotification(row!);
}

export function clearNotificationsLog(userId: number): void {
  runWrite('DELETE FROM notifications_log WHERE user_id = ?', [userId]);
}

// ---------- SETTINGS (PER-USER ISOLATED) ----------

function getStoredUserSettings(userId: number): AppSettingsRaw {
  const rows = queryAll('SELECT key, value FROM user_settings WHERE user_id = ?', [userId]);
  const merged: Record<string, unknown> = { ...DEFAULT_USER_SETTINGS };
  for (const row of rows) {
    const key = String(row.key);
    if (key in DEFAULT_USER_SETTINGS) {
      try {
        merged[key] = JSON.parse(String(row.value));
      } catch {
        // Keep default if corrupt
      }
    }
  }
  return merged as unknown as AppSettingsRaw;
}

export function getSettingsRaw(userId: number): AppSettingsRaw {
  const result = getStoredUserSettings(userId);
  // Allow host-level delivery credentials to send reminders to THIS user's own Chat ID / Email
  // Never fall back to another user's chatId or emailRecipient.
  if (!result.telegramBotToken && process.env.TELEGRAM_BOT_TOKEN) {
    result.telegramBotToken = process.env.TELEGRAM_BOT_TOKEN.trim();
  }
  if (!result.smtpHost && process.env.SMTP_HOST) {
    result.smtpHost = process.env.SMTP_HOST.trim();
    result.smtpPort = Number(process.env.SMTP_PORT || 587);
    result.smtpSecure = result.smtpPort === 465;
  }
  if (!result.smtpUser && process.env.SMTP_USER) {
    result.smtpUser = process.env.SMTP_USER.trim();
  }
  if (!result.smtpPass && process.env.SMTP_PASS) {
    result.smtpPass = process.env.SMTP_PASS.trim();
  }
  if (!result.smtpFrom && process.env.SMTP_FROM) {
    result.smtpFrom = process.env.SMTP_FROM.trim();
  }
  return result;
}

function maskToken(token: string): string {
  if (!token) return '';
  if (token.length <= 8) return '••••••••';
  return `${token.slice(0, 4)}••••${token.slice(-4)}`;
}

export function getSettingsPublic(userId: number): AppSettingsPublic {
  const stored = getStoredUserSettings(userId);
  const raw = getSettingsRaw(userId);
  const { telegramBotToken, smtpPass, ...rest } = stored;
  const sharedTelegramAvailable = Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());
  const sharedEmailAvailable = Boolean(
    process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim()
  );

  // Never expose host-level SMTP email addresses/servers to client UI when user has not entered their own
  return {
    ...rest,
    telegramBotTokenConfigured: Boolean(raw.telegramBotToken),
    telegramBotTokenMask: telegramBotToken ? maskToken(telegramBotToken) : '',
    smtpPassConfigured: Boolean(raw.smtpPass),
    sharedTelegramAvailable,
    sharedEmailAvailable,
  };
}

export function updateSettings(
  patch: Partial<AppSettingsRaw> & {
    clearTelegramBotToken?: boolean;
    clearSmtpPass?: boolean;
  },
  userId: number
): AppSettingsPublic {
  // Read ONLY the user's own stored settings so host env secrets are never persisted into user_settings
  const current = getStoredUserSettings(userId);
  const next: AppSettingsRaw = { ...current };

  for (const [key, value] of Object.entries(patch)) {
    if (key === 'clearTelegramBotToken' || key === 'clearSmtpPass') continue;
    if (value === undefined) continue;
    if (key === 'telegramBotToken') {
      if (typeof value === 'string' && value.trim() !== '') {
        next.telegramBotToken = value.trim();
      }
      continue;
    }
    if (key === 'smtpPass') {
      if (typeof value === 'string' && value.trim() !== '') {
        next.smtpPass = value.trim();
      }
      continue;
    }
    (next as unknown as Record<string, unknown>)[key] = value;
  }

  if (patch.clearTelegramBotToken) {
    next.telegramBotToken = '';
  }
  if (patch.clearSmtpPass) {
    next.smtpPass = '';
  }

  const isGmailAccount =
    next.smtpHost.toLowerCase().includes('gmail.com') ||
    next.smtpHost.toLowerCase().includes('googlemail.com') ||
    /@(gmail|googlemail)\.com$/i.test(next.smtpUser);
  if (isGmailAccount && next.smtpPass) {
    next.smtpPass = next.smtpPass.replace(/\s+/g, '');
  }

  for (const [key, value] of Object.entries(next)) {
    runWrite(
      'INSERT INTO user_settings (user_id, key, value) VALUES (?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value',
      [userId, key, JSON.stringify(value)]
    );
  }

  return getSettingsPublic(userId);
}

// ---------- BACKUP (PER-USER ISOLATED) ----------

export function exportBackupData(userId: number) {
  const settings = getSettingsPublic(userId);
  return {
    exportedAt: new Date().toISOString(),
    app: 'Automated Repeated Daily Task Reminder System',
    version: 2,
    tasks: listTasks(userId),
    notes: listNotes(userId),
    settings,
    notificationsLog: listNotifications(200, userId),
  };
}

export function importBackupData(
  payload: {
    tasks?: Array<Partial<TaskRecord>>;
    notes?: Array<Partial<NoteRecord>>;
  },
  userId: number
): { importedTasks: number; importedNotes: number } {
  let importedTasks = 0;
  let importedNotes = 0;

  if (Array.isArray(payload.tasks)) {
    for (const t of payload.tasks) {
      if (!t || typeof t.title !== 'string' || !t.title.trim()) continue;
      const dueDate =
        typeof t.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.dueDate)
          ? t.dueDate
          : todayDateString();
      const dueTime =
        typeof t.dueTime === 'string' && /^\d{2}:\d{2}$/.test(t.dueTime)
          ? t.dueTime
          : '09:00';
      const created = createTask(
        {
          title: t.title,
          description: typeof t.description === 'string' ? t.description : '',
          category: typeof t.category === 'string' ? t.category : 'Work',
          priority: t.priority === 'low' || t.priority === 'high' ? t.priority : 'medium',
          dueDate,
          dueTime,
          reminderMinutes:
            typeof t.reminderMinutes === 'number' ? Math.max(0, Math.min(1440, t.reminderMinutes)) : 5,
          recurrence:
            t.recurrence === 'daily' ||
            t.recurrence === 'weekdays' ||
            t.recurrence === 'weekly' ||
            t.recurrence === 'monthly'
              ? t.recurrence
              : 'none',
          voiceEnabled: t.voiceEnabled !== false,
          notifyBrowser: t.notifyBrowser !== false,
          notifyTelegram: Boolean(t.notifyTelegram),
          notifyEmail: Boolean(t.notifyEmail),
        },
        userId
      );
      if (t.status === 'completed') {
        updateTask(created.id, { status: 'completed' }, userId);
      }
      importedTasks += 1;
    }
  }

  if (Array.isArray(payload.notes)) {
    for (const n of payload.notes) {
      if (!n || typeof n.title !== 'string') continue;
      createNote(
        {
          title: n.title,
          content: typeof n.content === 'string' ? n.content : '',
          taskId: null,
          pinned: Boolean(n.pinned),
        },
        userId
      );
      importedNotes += 1;
    }
  }

  return { importedTasks, importedNotes };
}
