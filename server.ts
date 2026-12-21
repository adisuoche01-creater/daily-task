import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  addNotificationLog,
  clearCompletedTasks,
  clearNotificationsLog,
  createNote,
  createSession,
  createTask,
  createUser,
  deleteNote,
  deleteSession,
  deleteTask,
  exportBackupData,
  findUserByEmail,
  getNoteById,
  getSettingsPublic,
  getSettingsRaw,
  getTaskById,
  getUserBySessionToken,
  importBackupData,
  initDatabase,
  listNotes,
  listNotifications,
  listTasks,
  nextRecurrenceDate,
  updateNote,
  updateSettings,
  updateTask,
  verifyPassword,
} from './server/db.ts';
import { sendEmailNotification } from './server/services/emailService.ts';
import { alertBus, dispatchTaskAlerts, startScheduler } from './server/services/scheduler.ts';
import {
  findTelegramChatIds,
  formatTelegramTaskCard,
  sendTelegramMessage,
} from './server/services/telegramService.ts';
import { synthesizeNeuralSpeech } from './server/services/ttsService.ts';
import type { AuthUser, LiveAlertEvent } from './server/types.ts';

const PORT = Number(process.env.PORT || 3000);

interface AuthedRequest extends Request {
  authUser?: AuthUser;
  authToken?: string;
}

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^\d{2}:\d{2}$/;

const registerSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(128),
  language: z.enum(['en', 'am']).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(128),
});

const createTaskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).optional(),
  category: z.string().trim().min(1).max(40).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  dueDate: z.string().regex(dateRegex),
  dueTime: z.string().regex(timeRegex),
  reminderMinutes: z.number().int().min(0).max(1440).optional(),
  recurrence: z.enum(['none', 'daily', 'weekdays', 'weekly', 'monthly']).optional(),
  voiceEnabled: z.boolean().optional(),
  notifyBrowser: z.boolean().optional(),
  notifyTelegram: z.boolean().optional(),
  notifyEmail: z.boolean().optional(),
});

const updateTaskSchema = createTaskSchema.partial().extend({
  status: z.enum(['pending', 'completed']).optional(),
});

const createNoteSchema = z.object({
  title: z.string().max(200).default('Untitled Note'),
  content: z.string().max(50_000).optional(),
  taskId: z.number().int().positive().nullable().optional(),
  pinned: z.boolean().optional(),
});

const updateNoteSchema = createNoteSchema.partial();

const settingsPatchSchema = z.object({
  language: z.enum(['en', 'am']).optional(),
  theme: z.enum(['light', 'dark']).optional(),
  defaultReminderMinutes: z.number().int().min(0).max(1440).optional(),
  quietHoursEnabled: z.boolean().optional(),
  quietHoursStart: z.string().regex(timeRegex).optional(),
  quietHoursEnd: z.string().regex(timeRegex).optional(),
  voiceEnabled: z.boolean().optional(),
  voiceGender: z.enum(['female', 'male']).optional(),
  voiceName: z.string().max(200).optional(),
  voiceRate: z.number().min(0.5).max(2.0).optional(),
  voiceVolume: z.number().min(0).max(1).optional(),
  chimeType: z.enum(['bell', 'chime', 'pulse', 'none']).optional(),
  browserNotificationsEnabled: z.boolean().optional(),
  telegramEnabled: z.boolean().optional(),
  telegramBotToken: z.string().max(200).optional(),
  telegramChatId: z.string().max(100).optional(),
  clearTelegramBotToken: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
  smtpHost: z.string().max(200).optional(),
  smtpPort: z.number().int().min(1).max(65535).optional(),
  smtpSecure: z.boolean().optional(),
  smtpUser: z.string().max(200).optional(),
  smtpPass: z.string().max(300).optional(),
  clearSmtpPass: z.boolean().optional(),
  smtpFrom: z.string().max(200).optional(),
  emailRecipient: z.string().max(200).optional(),
});

// Single-use short-lived SSE tickets so long-lived session tokens never appear in URLs
const sseTickets = new Map<string, { userId: number; expiresAt: number }>();

function issueSseTicket(userId: number): string {
  const now = Date.now();
  for (const [k, v] of sseTickets.entries()) {
    if (v.expiresAt <= now) sseTickets.delete(k);
  }
  const ticket = crypto.randomBytes(24).toString('hex');
  sseTickets.set(ticket, { userId, expiresAt: now + 60_000 });
  return ticket;
}

function consumeSseTicket(ticket: string): number | null {
  if (!ticket) return null;
  const entry = sseTickets.get(ticket);
  if (!entry) return null;
  sseTickets.delete(ticket);
  if (entry.expiresAt <= Date.now()) return null;
  return entry.userId;
}

// Lightweight per-IP sliding window limiter for auth endpoints
const authAttempts = new Map<string, number[]>();
function checkAuthRateLimit(ip: string, maxAttempts = 20, windowMs = 60_000): boolean {
  const now = Date.now();
  const list = (authAttempts.get(ip) ?? []).filter((ts) => now - ts < windowMs);
  if (list.length >= maxAttempts) return false;
  list.push(now);
  authAttempts.set(ip, list);
  return true;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const user = getUserBySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Session expired or invalid' });
    return;
  }
  req.authUser = user;
  req.authToken = token;
  next();
}

function parseId(req: Request): number | null {
  const num = Number(req.params.id);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function getTodayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parseLocalDueMs(dueDate: string, dueTime: string): number {
  const [y, m, d] = dueDate.split('-').map(Number);
  const [hh, mm] = dueTime.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0).getTime();
}

async function bootstrap() {
  await initDatabase();
  startScheduler();

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public health check (no internal file paths)
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, time: new Date().toISOString() });
  });

  // ---------- AUTH ROUTES ----------

  app.post('/api/auth/register', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAuthRateLimit(`reg:${ip}`, 15, 60_000)) {
      res.status(429).json({ error: 'Too many attempts. Please try again in a minute.' });
      return;
    }
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Please enter your name, a valid email, and a password of at least 8 characters.',
      });
      return;
    }
    try {
      const user = createUser(parsed.data);
      const session = createSession(user.id);
      res.status(201).json({ user, token: session.token, expiresAt: session.expiresAt });
    } catch (err) {
      if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }
      res.status(500).json({ error: 'Could not create account. Please try again.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAuthRateLimit(`login:${ip}`, 20, 60_000)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a minute.' });
      return;
    }
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid email or password.' });
      return;
    }
    const record = findUserByEmail(parsed.data.email);
    if (!record || !verifyPassword(parsed.data.password, record.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const session = createSession(record.id);
    res.json({
      user: { id: record.id, name: record.name, email: record.email, createdAt: record.createdAt },
      token: session.token,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/auth/logout', (req: AuthedRequest, res) => {
    const token = extractBearerToken(req);
    if (token) {
      deleteSession(token);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.authUser });
  });

  app.post('/api/auth/sse-ticket', requireAuth, (req: AuthedRequest, res) => {
    const ticket = issueSseTicket(req.authUser!.id);
    res.json({ ticket });
  });

  // Real-time Server-Sent Events stream (authenticated via single-use ticket, scoped per user)
  app.get('/api/events', (req: Request, res: Response) => {
    const ticketParam = typeof req.query.ticket === 'string' ? req.query.ticket : '';
    const clientUserId = consumeSseTicket(ticketParam);
    if (!clientUserId) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const onAlert = (event: LiveAlertEvent) => {
      if (event.userId !== clientUserId) return;
      const { userId: _omit, ...safeEvent } = event;
      res.write(`data: ${JSON.stringify(safeEvent)}\n\n`);
    };

    const heartbeat = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 25_000);

    alertBus.on('alert', onAlert);
    req.on('close', () => {
      clearInterval(heartbeat);
      alertBus.off('alert', onAlert);
    });
  });

  // ---------- PROTECTED USER ROUTES ----------

  // Dashboard summary
  app.get('/api/dashboard', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const tasks = listTasks(userId);
    const today = getTodayLocal();
    const nowMs = Date.now();
    const next24hMs = nowMs + 24 * 60 * 60_000;

    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'completed').length;
    const pending = tasks.filter((t) => t.status === 'pending');
    const todayTasks = tasks.filter((t) => t.dueDate === today);
    const todayCompleted = todayTasks.filter((t) => t.status === 'completed').length;
    const overdue = pending.filter((t) => parseLocalDueMs(t.dueDate, t.dueTime) < nowMs);
    const dueSoon = pending.filter((t) => {
      const ms = parseLocalDueMs(t.dueDate, t.dueTime);
      return ms >= nowMs && ms <= next24hMs;
    });

    const categoryMap = new Map<string, { category: string; total: number; completed: number }>();
    for (const t of tasks) {
      const entry = categoryMap.get(t.category) ?? { category: t.category, total: 0, completed: 0 };
      entry.total += 1;
      if (t.status === 'completed') entry.completed += 1;
      categoryMap.set(t.category, entry);
    }

    const priorityBreakdown = {
      high: pending.filter((t) => t.priority === 'high').length,
      medium: pending.filter((t) => t.priority === 'medium').length,
      low: pending.filter((t) => t.priority === 'low').length,
    };

    const todayDate = new Date();
    const dayOfWeek = todayDate.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(todayDate);
    monday.setDate(todayDate.getDate() + mondayOffset);
    const weekdayShort = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const weeklyActivity = weekdayShort.map((label, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      const isoDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const dayTasks = tasks.filter((t) => t.dueDate === isoDate);
      return {
        date: isoDate,
        label,
        total: dayTasks.length,
        completed: dayTasks.filter((t) => t.status === 'completed').length,
        isToday: isoDate === today,
      };
    });

    res.json({
      today,
      stats: {
        total,
        completed,
        pending: pending.length,
        todayTotal: todayTasks.length,
        todayCompleted,
        overdueCount: overdue.length,
        dueSoonCount: dueSoon.length,
        completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
      },
      categories: Array.from(categoryMap.values()).sort((a, b) => b.total - a.total),
      priorityBreakdown,
      weeklyActivity,
      upcoming: [...overdue, ...dueSoon]
        .sort((a, b) => parseLocalDueMs(a.dueDate, a.dueTime) - parseLocalDueMs(b.dueDate, b.dueTime))
        .slice(0, 6),
      todayAgenda: todayTasks.sort((a, b) => a.dueTime.localeCompare(b.dueTime)),
      recentNotifications: listNotifications(6, userId),
    });
  });

  // Tasks CRUD
  app.get('/api/tasks', requireAuth, (req: AuthedRequest, res) => {
    res.json(listTasks(req.authUser!.id));
  });

  app.post('/api/tasks', requireAuth, (req: AuthedRequest, res) => {
    const parsed = createTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid task data', details: parsed.error.flatten() });
      return;
    }
    const created = createTask(parsed.data, req.authUser!.id);
    res.status(201).json(created);
  });

  app.delete('/api/tasks/completed/clear', requireAuth, (req: AuthedRequest, res) => {
    const removed = clearCompletedTasks(req.authUser!.id);
    res.json({ removed });
  });

  app.patch('/api/tasks/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = parseId(req);
    if (!id) {
      res.status(400).json({ error: 'Invalid task id' });
      return;
    }
    const parsed = updateTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid update payload', details: parsed.error.flatten() });
      return;
    }
    const updated = updateTask(id, parsed.data, req.authUser!.id);
    if (!updated) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.json(updated);
  });

  app.delete('/api/tasks/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = parseId(req);
    if (!id) {
      res.status(400).json({ error: 'Invalid task id' });
      return;
    }
    const deleted = deleteTask(id, req.authUser!.id);
    if (!deleted) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/tasks/:id/complete', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const id = parseId(req);
    if (!id) {
      res.status(400).json({ error: 'Invalid task id' });
      return;
    }
    const task = getTaskById(id, userId);
    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    const updated = updateTask(id, { status: nextStatus }, userId);

    let spawnedTask = null;
    if (nextStatus === 'completed' && task.recurrence !== 'none') {
      const nextDate = nextRecurrenceDate(task.dueDate, task.recurrence);
      if (nextDate) {
        spawnedTask = createTask(
          {
            title: task.title,
            description: task.description,
            category: task.category,
            priority: task.priority,
            dueDate: nextDate,
            dueTime: task.dueTime,
            reminderMinutes: task.reminderMinutes,
            recurrence: task.recurrence,
            voiceEnabled: task.voiceEnabled,
            notifyBrowser: task.notifyBrowser,
            notifyTelegram: task.notifyTelegram,
            notifyEmail: task.notifyEmail,
          },
          userId
        );
      }
    }

    res.json({ task: updated, spawnedTask });
  });

  app.post('/api/tasks/:id/snooze', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const id = parseId(req);
    if (!id) {
      res.status(400).json({ error: 'Invalid task id' });
      return;
    }
    const minutesSchema = z.object({ minutes: z.number().int().min(1).max(1440).default(15) });
    const parsed = minutesSchema.safeParse(req.body ?? {});
    const minutes = parsed.success ? parsed.data.minutes : 15;
    const snoozedUntil = new Date(Date.now() + minutes * 60_000).toISOString();

    const updated = updateTask(id, { snoozedUntil, notifiedAt: null, status: 'pending' }, userId);
    if (!updated) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.json(updated);
  });

  app.post('/api/tasks/:id/notify', requireAuth, async (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const id = parseId(req);
    if (!id) {
      res.status(400).json({ error: 'Invalid task id' });
      return;
    }
    const task = getTaskById(id, userId);
    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    const bodySchema = z.object({
      channels: z.array(z.enum(['browser', 'voice', 'telegram', 'email'])).min(1).optional(),
    });
    const parsed = bodySchema.safeParse(req.body ?? {});
    const channels = parsed.success ? parsed.data.channels : undefined;
    const outcome = await dispatchTaskAlerts(task, userId, { manual: true, channels });
    res.json(outcome);
  });

  // Notes CRUD
  app.get('/api/notes', requireAuth, (req: AuthedRequest, res) => {
    res.json(listNotes(req.authUser!.id));
  });

  app.post('/api/notes', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const parsed = createNoteSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid note payload', details: parsed.error.flatten() });
      return;
    }
    if (parsed.data.taskId && !getTaskById(parsed.data.taskId, userId)) {
      res.status(400).json({ error: 'Linked task does not exist' });
      return;
    }
    res.status(201).json(createNote(parsed.data, userId));
  });

  app.patch('/api/notes/:id', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const id = parseId(req);
    if (!id) {
      res.status(400).json({ error: 'Invalid note id' });
      return;
    }
    const parsed = updateNoteSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid note update', details: parsed.error.flatten() });
      return;
    }
    if (parsed.data.taskId && !getTaskById(parsed.data.taskId, userId)) {
      res.status(400).json({ error: 'Linked task does not exist' });
      return;
    }
    const updated = updateNote(id, parsed.data, userId);
    if (!updated) {
      res.status(404).json({ error: 'Note not found' });
      return;
    }
    res.json(updated);
  });

  app.delete('/api/notes/:id', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const id = parseId(req);
    if (!id) {
      res.status(400).json({ error: 'Invalid note id' });
      return;
    }
    if (!getNoteById(id, userId)) {
      res.status(404).json({ error: 'Note not found' });
      return;
    }
    deleteNote(id, userId);
    res.json({ ok: true });
  });

  // Notifications Log
  app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
    const limit = Number(req.query.limit ?? 100);
    res.json(listNotifications(Number.isFinite(limit) ? limit : 100, req.authUser!.id));
  });

  app.post('/api/notifications/clear', requireAuth, (req: AuthedRequest, res) => {
    clearNotificationsLog(req.authUser!.id);
    res.json({ ok: true });
  });

  app.post('/api/notifications/log-test', requireAuth, (req: AuthedRequest, res) => {
    const schema = z.object({
      channel: z.enum(['browser', 'voice']),
      message: z.string().trim().min(1).max(300),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid test log payload' });
      return;
    }
    const record = addNotificationLog(
      {
        taskId: null,
        taskTitle: parsed.data.channel === 'voice' ? 'Voice Alert Test' : 'Browser Alert Test',
        channel: parsed.data.channel,
        status: 'sent',
        message: parsed.data.message,
      },
      req.authUser!.id
    );
    res.status(201).json(record);
  });

  // Settings (per-user, secrets masked on read)
  app.get('/api/settings', requireAuth, (req: AuthedRequest, res) => {
    res.json(getSettingsPublic(req.authUser!.id));
  });

  app.put('/api/settings', requireAuth, (req: AuthedRequest, res) => {
    const parsed = settingsPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid settings payload', details: parsed.error.flatten() });
      return;
    }
    res.json(updateSettings(parsed.data, req.authUser!.id));
  });

  // Test Telegram Bot integration (per-user chatId)
  app.post('/api/telegram/test', requireAuth, async (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const raw = getSettingsRaw(userId);
    const bodySchema = z.object({
      botToken: z.string().max(200).optional(),
      chatId: z.string().max(100).optional(),
    });
    const parsed = bodySchema.safeParse(req.body ?? {});
    const token =
      parsed.success && parsed.data.botToken?.trim()
        ? parsed.data.botToken.trim()
        : raw.telegramBotToken;
    const chatId =
      parsed.success && parsed.data.chatId?.trim()
        ? parsed.data.chatId.trim()
        : raw.telegramChatId;

    const now = new Date();
    const dueDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const dueTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const sampleMsg =
      raw.language === 'am'
        ? 'ማሳሰቢያ፡ ሰዓቱ ስለደረሰ አሁን ሂድ ኳስ ለመጫወት።'
        : "Reminder: It's time now — go now for Football!";
    const cardHtml = formatTelegramTaskCard(
      {
        title: raw.language === 'am' ? 'ኳስ' : 'Football',
        dueDate,
        dueTime,
        recurrence: 'daily',
        description:
          raw.language === 'am'
            ? 'የቴሌግራም ማሳወቂያዎ በትክክል እየሠራ ነው።'
            : 'Your Telegram reminders are ready.',
      },
      sampleMsg,
      raw.language
    );

    const outcome = await sendTelegramMessage(token, chatId, cardHtml, {
      lang: raw.language,
      parseMode: 'HTML',
    });
    addNotificationLog(
      {
        taskId: null,
        taskTitle: raw.language === 'am' ? 'የቴሌግራም ፍተሻ' : 'Telegram Test',
        channel: 'telegram',
        status: outcome.ok ? 'sent' : 'failed',
        message: sampleMsg,
        errorDetail: outcome.error ?? null,
      },
      userId
    );
    res.status(outcome.ok ? 200 : 400).json(outcome);
  });

  // Discover numeric Telegram Chat IDs from recent bot messages
  app.post('/api/telegram/find-chat-id', requireAuth, async (req: AuthedRequest, res) => {
    const raw = getSettingsRaw(req.authUser!.id);
    const bodySchema = z.object({
      botToken: z.string().max(200).optional(),
    });
    const parsed = bodySchema.safeParse(req.body ?? {});
    const token =
      parsed.success && parsed.data.botToken?.trim()
        ? parsed.data.botToken.trim()
        : raw.telegramBotToken;

    const outcome = await findTelegramChatIds(token, raw.language);
    res.status(outcome.ok ? 200 : 400).json(outcome);
  });

  // Server-side Neural TTS (fluent Amharic + English)
  app.post('/api/tts', requireAuth, async (req: AuthedRequest, res) => {
    const schema = z.object({
      text: z.string().trim().min(1).max(600),
      lang: z.enum(['am', 'en']).optional(),
      gender: z.enum(['female', 'male']).optional(),
      rate: z.number().min(0.6).max(1.6).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid TTS request' });
      return;
    }
    try {
      const settings = getSettingsRaw(req.authUser!.id);
      const result = await synthesizeNeuralSpeech(parsed.data.text, {
        lang: parsed.data.lang ?? settings.language,
        gender: parsed.data.gender ?? settings.voiceGender ?? 'female',
        rate: parsed.data.rate ?? settings.voiceRate ?? 1.0,
      });
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'no-store');
      res.send(result.audio);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Speech synthesis unavailable',
      });
    }
  });

  // Test Email integration (per-user recipient)
  app.post('/api/email/test', requireAuth, async (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const raw = getSettingsRaw(userId);
    const bodySchema = z.object({
      smtpHost: z.string().max(200).optional(),
      smtpPort: z.number().int().min(1).max(65535).optional(),
      smtpSecure: z.boolean().optional(),
      smtpUser: z.string().max(200).optional(),
      smtpPass: z.string().max(300).optional(),
      smtpFrom: z.string().max(200).optional(),
      emailRecipient: z.string().max(200).optional(),
    });
    const p = bodySchema.safeParse(req.body ?? {});
    const data = p.success ? p.data : {};

    const host = data.smtpHost?.trim() || raw.smtpHost;
    const port = data.smtpPort ?? raw.smtpPort;
    const secure = data.smtpSecure ?? raw.smtpSecure;
    const user = data.smtpUser?.trim() || raw.smtpUser;
    const pass = data.smtpPass?.trim() || raw.smtpPass;
    const from = data.smtpFrom?.trim() || raw.smtpFrom || user;
    const to = data.emailRecipient?.trim() || raw.emailRecipient || user;

    const subject =
      raw.language === 'am'
        ? 'አውቶማቲክ ተደጋጋሚ የዕለት ተግባር ማሳሰቢያ ሲስተም — የኢሜይል ፍተሻ'
        : 'Automated Repeated Daily Task Reminder System — Email Test';
    const body =
      raw.language === 'am'
        ? 'አውቶማቲክ ተደጋጋሚ የዕለት ተግባር ማሳሰቢያ ሲስተም፡ የኢሜይል ማሳወቂያዎ በትክክል እየሠራ ነው።'
        : 'Automated Repeated Daily Task Reminder System: Your email reminders are ready.';

    const outcome = await sendEmailNotification(
      { host, port, secure, user, pass, from, to },
      subject,
      body,
      raw.language
    );
    addNotificationLog(
      {
        taskId: null,
        taskTitle: raw.language === 'am' ? 'የኢሜይል ፍተሻ' : 'Email Test',
        channel: 'email',
        status: outcome.ok ? 'sent' : 'failed',
        message: body,
        errorDetail: outcome.error ?? null,
      },
      userId
    );
    res
      .status(outcome.ok ? 200 : 400)
      .json(outcome.ok ? outcome : { ...outcome, error: outcome.message, detail: outcome.error });
  });

  // Backup export & import (strictly scoped to signed-in user)
  app.get('/api/backup/export', requireAuth, (req: AuthedRequest, res) => {
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="daily-task-backup-${getTodayLocal()}.json"`
    );
    res.json(exportBackupData(req.authUser!.id));
  });

  app.post('/api/backup/import', requireAuth, (req: AuthedRequest, res) => {
    const schema = z.object({
      tasks: z.array(z.record(z.string(), z.unknown())).optional(),
      notes: z.array(z.record(z.string(), z.unknown())).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid backup JSON file' });
      return;
    }
    const result = importBackupData(
      {
        tasks: parsed.data.tasks as Array<Record<string, unknown>> | undefined,
        notes: parsed.data.notes as Array<Record<string, unknown>> | undefined,
      },
      req.authUser!.id
    );
    res.json(result);
  });

  // Authenticated download of the standalone pure-Python daily_task/ project
  app.get('/api/python-project/zip', requireAuth, (_req: AuthedRequest, res) => {
    const srcDir = path.resolve(process.cwd(), 'daily_task');
    if (!fs.existsSync(srcDir)) {
      res.status(404).json({ error: 'Project archive not found.' });
      return;
    }
    const tmpZip = path.join(os.tmpdir(), `daily_task_pro_${Date.now()}.zip`);
    const script = [
      'import os, sys, zipfile',
      'src, dst = sys.argv[1], sys.argv[2]',
      'skip_dirs = {"__pycache__", ".pytest_cache", ".venv", ".buildozer", "bin"}',
      'with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as zf:',
      '    for root, dirs, files in os.walk(src):',
      '        dirs[:] = [d for d in dirs if d not in skip_dirs]',
      '        for name in files:',
      '            if name.endswith((".pyc", ".pyo", ".db", ".db-wal", ".db-shm")) or name == ".device_secret.key":',
      '                continue',
      '            full = os.path.join(root, name)',
      '            rel = os.path.join("daily_task", os.path.relpath(full, src))',
      '            zf.write(full, rel)',
    ].join('\n');

    execFile('python3', ['-c', script, srcDir, tmpZip], { timeout: 15_000 }, (err) => {
      if (err || !fs.existsSync(tmpZip)) {
        res.status(500).json({ error: 'Failed to package archive.' });
        return;
      }
      res.download(tmpZip, 'daily_task_pro_python.zip', () => {
        fs.unlink(tmpZip, () => undefined);
      });
    });
  });

  // Dev Vite middleware or production static files
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false, watch: null },
      appType: 'spa',
    });
    // Vite 8 still emits transport.connect() inside /@vite/client when HMR is disabled in middlewareMode.
    // Serving a WebSocket-free client keeps CSS injection and React transforms working without console WS errors.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const search = (url.match(/\\?.*$/) || [''])[0];
  const hash = (url.match(/#.*$/) || [''])[0];
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + hash;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use('/src/assets', express.static(path.join(distDir, 'src/assets')));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Automated Repeated Daily Task Reminder System running on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
