import { EventEmitter } from 'node:events';
import {
  addNotificationLog,
  createTask,
  getSettingsRaw,
  listAllPendingTasksForScheduler,
  listTasks,
  nextRecurrenceDate,
  updateTask,
} from '../db.ts';
import type { LiveAlertEvent, TaskRecord } from '../types.ts';
import { sendEmailNotification } from './emailService.ts';
import { sendTelegramMessage } from './telegramService.ts';

export const alertBus = new EventEmitter();
alertBus.setMaxListeners(100);

let timer: NodeJS.Timeout | null = null;
let ticking = false;

function parseLocalDueTimestamp(dueDate: string, dueTime: string): number | null {
  const matchDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dueDate);
  const matchTime = /^(\d{2}):(\d{2})$/.exec(dueTime);
  if (!matchDate || !matchTime) return null;
  const [, y, m, d] = matchDate;
  const [, hh, mm] = matchTime;
  const dt = new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt.getTime();
}

function isWithinQuietHours(enabled: boolean, start: string, end: string, now: Date): boolean {
  if (!enabled) return false;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return false;
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const startMins = sh * 60 + sm;
  const endMins = eh * 60 + em;
  if (startMins === endMins) return false;
  if (startMins < endMins) {
    return currentMins >= startMins && currentMins < endMins;
  }
  return currentMins >= startMins || currentMins < endMins;
}

export function formatAlertMessage(task: TaskRecord, lang: 'en' | 'am'): string {
  if (lang === 'am') {
    return `ማሳሰቢያ፡ "${task.title}" (${task.dueDate} ${task.dueTime}) — ${task.category} · ${
      task.priority === 'high' ? 'ከፍተኛ' : task.priority === 'medium' ? 'መካከለኛ' : 'ዝቅተኛ'
    }`;
  }
  return `Reminder: "${task.title}" is scheduled for ${task.dueDate} at ${task.dueTime} (${task.category} · ${task.priority} priority).`;
}

export async function dispatchTaskAlerts(
  task: TaskRecord,
  userId: number,
  options: { manual?: boolean; channels?: Array<'browser' | 'voice' | 'telegram' | 'email'> } = {}
): Promise<{ ok: boolean; results: Record<string, { ok: boolean; detail: string }> }> {
  const settings = getSettingsRaw(userId);
  const message = formatAlertMessage(task, settings.language);
  const results: Record<string, { ok: boolean; detail: string }> = {};

  const wantBrowser = options.channels ? options.channels.includes('browser') : task.notifyBrowser;
  const wantVoice = options.channels
    ? options.channels.includes('voice')
    : task.voiceEnabled && settings.voiceEnabled;
  const wantTelegram = options.channels ? options.channels.includes('telegram') : task.notifyTelegram;
  const wantEmail = options.channels ? options.channels.includes('email') : task.notifyEmail;

  if (wantBrowser || wantVoice) {
    const event: LiveAlertEvent = {
      id: `${task.id}-${Date.now()}`,
      userId,
      taskId: task.id,
      title: task.title,
      dueDate: task.dueDate,
      dueTime: task.dueTime,
      priority: task.priority,
      category: task.category,
      voiceEnabled: wantVoice,
      notifyBrowser: wantBrowser,
      message,
      triggeredAt: new Date().toISOString(),
    };
    alertBus.emit('alert', event);

    if (wantBrowser) {
      addNotificationLog(
        {
          taskId: task.id,
          taskTitle: task.title,
          channel: 'browser',
          status: 'sent',
          message,
        },
        userId
      );
      results.browser = { ok: true, detail: 'Dispatched to active browser sessions.' };
    }

    if (wantVoice) {
      addNotificationLog(
        {
          taskId: task.id,
          taskTitle: task.title,
          channel: 'voice',
          status: 'sent',
          message,
        },
        userId
      );
      results.voice = { ok: true, detail: 'Queued for device speech synthesis.' };
    }
  }

  if (wantTelegram) {
    if (!settings.telegramEnabled && !options.manual) {
      addNotificationLog(
        {
          taskId: task.id,
          taskTitle: task.title,
          channel: 'telegram',
          status: 'skipped',
          message,
          errorDetail: 'Telegram reminders are turned off in Settings.',
        },
        userId
      );
      results.telegram = { ok: false, detail: 'Telegram is turned off in Settings.' };
    } else {
      const header =
        settings.language === 'am'
          ? 'አውቶማቲክ ተደጋጋሚ የዕለት ተግባር ማሳሰቢያ ሲስተም'
          : 'Automated Repeated Daily Task Reminder System';
      const tgText = `${header}\n${message}${task.description ? `\n\n${task.description}` : ''}`;
      const res = await sendTelegramMessage(
        settings.telegramBotToken,
        settings.telegramChatId,
        tgText
      );
      addNotificationLog(
        {
          taskId: task.id,
          taskTitle: task.title,
          channel: 'telegram',
          status: res.ok ? 'sent' : 'failed',
          message,
          errorDetail: res.error ?? null,
        },
        userId
      );
      results.telegram = { ok: res.ok, detail: res.ok ? res.message : res.error || res.message };
    }
  }

  if (wantEmail) {
    if (!settings.emailEnabled && !options.manual) {
      addNotificationLog(
        {
          taskId: task.id,
          taskTitle: task.title,
          channel: 'email',
          status: 'skipped',
          message,
          errorDetail: 'Email reminders are turned off in Settings.',
        },
        userId
      );
      results.email = { ok: false, detail: 'Email reminders are turned off in Settings.' };
    } else {
      const footer =
        settings.language === 'am'
          ? 'በአውቶማቲክ ተደጋጋሚ የዕለት ተግባር ማሳሰቢያ ሲስተም የተላከ'
          : 'Sent by Automated Repeated Daily Task Reminder System';
      const subject =
        settings.language === 'am'
          ? `ማሳሰቢያ፡ ${task.title}`
          : `Reminder: ${task.title}`;
      const emailBody = `${message}\n${task.description ? `\n${task.description}\n` : ''}\n— ${footer}`;
      const res = await sendEmailNotification(
        {
          host: settings.smtpHost,
          port: settings.smtpPort,
          secure: settings.smtpSecure,
          user: settings.smtpUser,
          pass: settings.smtpPass,
          from: settings.smtpFrom || settings.smtpUser,
          to: settings.emailRecipient || settings.smtpUser,
        },
        subject,
        emailBody
      );
      addNotificationLog(
        {
          taskId: task.id,
          taskTitle: task.title,
          channel: 'email',
          status: res.ok ? 'sent' : 'failed',
          message,
          errorDetail: res.error ?? null,
        },
        userId
      );
      results.email = { ok: res.ok, detail: res.ok ? res.message : res.error || res.message };
    }
  }

  return { ok: true, results };
}

async function runSchedulerTick(): Promise<void> {
  if (ticking) return;
  ticking = true;
  try {
    const now = new Date();
    const nowMs = now.getTime();
    const pendingEntries = listAllPendingTasksForScheduler();

    for (const { task, userId } of pendingEntries) {
      const settings = getSettingsRaw(userId);
      if (
        isWithinQuietHours(
          settings.quietHoursEnabled,
          settings.quietHoursStart,
          settings.quietHoursEnd,
          now
        )
      ) {
        continue;
      }

      const dueMs = parseLocalDueTimestamp(task.dueDate, task.dueTime);
      if (dueMs === null) continue;

      const snoozeMs = task.snoozedUntil ? Date.parse(task.snoozedUntil) : NaN;
      const triggerMs = !Number.isNaN(snoozeMs)
        ? snoozeMs
        : dueMs - Math.max(0, task.reminderMinutes) * 60_000;

      // Trigger if due within window (and not more than 12 hours stale to avoid flooding old tasks on boot)
      if (nowMs >= triggerMs && nowMs - dueMs <= 12 * 60 * 60_000) {
        updateTask(task.id, { notifiedAt: now.toISOString(), snoozedUntil: null }, userId);
        await dispatchTaskAlerts(task, userId);

        // Automatically queue the next occurrence for recurring tasks
        if (task.recurrence !== 'none') {
          const nextDate = nextRecurrenceDate(task.dueDate, task.recurrence);
          if (nextDate) {
            const userTasks = listTasks(userId);
            const existsNext = userTasks.some(
              (other) =>
                other.id !== task.id &&
                other.status === 'pending' &&
                other.title === task.title &&
                other.dueDate === nextDate &&
                other.dueTime === task.dueTime
            );
            if (!existsNext) {
              createTask(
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
        }
      }
    }
  } catch (err) {
    console.error('[Scheduler] Tick failed:', err instanceof Error ? err.message : err);
  } finally {
    ticking = false;
  }
}

export function startScheduler(): void {
  if (timer) return;
  timer = setInterval(() => {
    void runSchedulerTick();
  }, 15_000);
}

export function stopScheduler(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
