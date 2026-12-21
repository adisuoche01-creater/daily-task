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
import { formatTelegramTaskCard, sendTelegramMessage } from './telegramService.ts';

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
  const cleanTitle = task.title.trim().replace(/\s+/g, ' ');
  if (!cleanTitle) {
    return lang === 'am'
      ? 'ማሳሰቢያ፡ የተመደበው ሰዓት ደርሷል።'
      : 'Reminder: It is time for your scheduled task.';
  }
  if (lang === 'am') {
    if (
      cleanTitle.includes('ሰዓቱ ስለደረሰ') ||
      cleanTitle.includes('አሁን ሂድ') ||
      cleanTitle.includes('በግዜ ሂድ')
    ) {
      return /[።!.]$/.test(cleanTitle) ? cleanTitle : `${cleanTitle}።`;
    }
    const core = cleanTitle.replace(/[።.!?,;:]+$/, '');
    if (/እጫወታለ|ልጫወት|መጫወት|ኳስ/.test(core)) {
      const subject = core.replace(/\s*(?:እጫወታለ[ሁው]|ልጫወት|መጫወት|ለመጫወት)$/, '').trim() || 'ጨዋታ';
      return `ማሳሰቢያ፡ ${subject} ለመጫወት ሰዓቱ ስለደረሰ በግዜ ሂድ።`;
    }
    const rules: Array<[RegExp, string]> = [
      [/\s*(?:እበላለ[ሁው]|ልብላ|መብላት|ለመብላት)$/, 'ብላ'],
      [/\s*(?:እጠጣለ[ሁው]|ልጠጣ|መጠጣት|ለመጠጣት)$/, 'ጠጣ'],
      [/\s*(?:አነባለ[ሁው]|ላንብብ|ማንበብ|ለማንበብ)$/, 'አንብብ'],
      [/\s*(?:አጠናለ[ሁው]|ላጥና|ማጥናት|ለማጥናት)$/, 'አጥና'],
      [/\s*(?:እተኛለ[ሁው]|ልተኛ|መተኛት|ለመተኛት)$/, 'ተኛ'],
      [/\s*(?:እነሳለ[ሁው]|ልነሳ|መነሳት|ለመነሳት)$/, 'ተነስ'],
      [/\s*(?:እጸልያለ[ሁው]|ልጸልይ|መጸለይ|ለመጸለይ)$/, 'ጸልይ'],
      [/\s*(?:እሰግዳለ[ሁው]|ልስገድ|መስገድ|ለመስገድ)$/, 'ስገድ'],
      [/\s*(?:እወስዳለ[ሁው]|ልውሰድ|መውሰድ|ለመውሰድ)$/, 'ውሰድ'],
      [/\s*(?:እታጠባለ[ሁው]|ልታጠብ|መታጠብ|ለመታጠብ)$/, 'ታጠብ'],
      [/\s*(?:እጽፋለ[ሁው]|ልጻፍ|መጻፍ|ለመጻፍ)$/, 'ጻፍ'],
      [/\s*(?:እመለሳለ[ሁው]|ልመለስ|መመለስ|ለመመለስ)$/, 'ተመለስ'],
      [/\s*(?:እገዛለ[ሁው]|ልግዛ|መግዛት|ለመግዛት)$/, 'ግዛ'],
      [/\s*(?:እደውላለ[ሁው]|ልደውል|መደወል|ለመደወል)$/, 'ደውል'],
      [/\s*(?:አዘጋጃለ[ሁው]|ላዘጋጅ|ማዘጋጀት|ለማዘጋጀት)$/, 'አዘጋጅ'],
      [/\s*(?:አጸዳለ[ሁው]|ላጽዳ|ማጽዳት|ለማጽዳት)$/, 'አጽዳ'],
      [/\s*(?:እማራለ[ሁው]|ልማር|መማር|ለመማር)$/, 'ተማር'],
      [/\s*(?:እገናኛለ[ሁው]|ልገናኝ|መገናኘት|ለመገናኘት)$/, 'ተገናኝ'],
      [/\s*(?:እለማመዳለ[ሁው]|ልለማመድ|መለማመድ|ለመለማመድ)$/, 'ተለማመድ'],
      [/\s*(?:እሰራለ[ሁው]|ልስራ|መስራት|ለመስራት)$/, 'ስራ'],
    ];
    for (const [pattern, cmd] of rules) {
      if (pattern.test(core)) {
        const prefix = core.replace(pattern, '').trim();
        if (cmd === 'ስራ' && /(ስፖርት|ጂም|ልምምድ)/.test(prefix)) {
          return `ማሳሰቢያ፡ ${prefix} ለመስራት ሰዓቱ ስለደረሰ በግዜ ሂድ።`;
        }
        return `ማሳሰቢያ፡ ሰዓቱ ስለደረሰ አሁን ሂድ ${`${prefix} ${cmd}`.trim()}።`;
      }
    }
    if (/\s*(?:እሮጣለ[ሁው]|ልሮጥ|መሮጥ|ለመሮጥ)$/.test(core)) {
      const prefix = core.replace(/\s*(?:እሮጣለ[ሁው]|ልሮጥ|መሮጥ|ለመሮጥ)$/, '').trim();
      return `ማሳሰቢያ፡ ${`${prefix} ለመሮጥ`.trim()} ሰዓቱ ስለደረሰ በግዜ ሂድ።`;
    }
    if (/\s*(?:እሄዳለ[ሁው]|ልሂድ|መሄድ|ለመሄድ)$/.test(core)) {
      const prefix = core.replace(/\s*(?:እሄዳለ[ሁው]|ልሂድ|መሄድ|ለመሄድ)$/, '').trim();
      const target =
        prefix && !prefix.startsWith('ወደ') ? `ወደ ${prefix} ለመሄድ` : `${prefix} ለመሄድ`.trim();
      return `ማሳሰቢያ፡ ${target} ሰዓቱ ስለደረሰ በግዜ ሂድ።`;
    }
    if (/\s*አለብኝ$/.test(core)) {
      const prefix = core.replace(/\s*አለብኝ$/, '').trim();
      if (prefix) return `ማሳሰቢያ፡ ${prefix} ሰዓቱ ስለደረሰ በግዜ ሂድ።`;
    }
    if (/^(?:ምሳ|ቁርስ|እራት|ምግብ)(?:\s+በግዜ)?$/.test(core)) {
      return `ማሳሰቢያ፡ ሰዓቱ ስለደረሰ አሁን ሂድ ${core} ብላ።`;
    }
    return `ማሳሰቢያ፡ ${core} ሰዓቱ ስለደረሰ በግዜ ሂድ።`;
  }
  const coreEn = cleanTitle.replace(/[.!?]+$/, '');
  const stripped = coreEn
    .replace(
      /^(?:i\s+will|i'll|i\s+am\s+going\s+to|i'm\s+going\s+to|i\s+need\s+to|i\s+have\s+to|i\s+want\s+to|go\s+to)\s+/i,
      ''
    )
    .trim();
  const actionEn = stripped || coreEn;
  const startsWithVerb =
    /^(?:play|eat|drink|read|study|work|sleep|pray|run|go|take|write|call|buy|clean|learn|meet|practice|exercise|cook|walk|attend)\b/i.test(
      actionEn
    );
  return startsWithVerb
    ? `Reminder: It's time to ${actionEn} — go on time!`
    : `Reminder: It's time for ${actionEn} — go on time!`;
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
      const tgCardHtml = formatTelegramTaskCard(task, message, settings.language);
      const res = await sendTelegramMessage(
        settings.telegramBotToken,
        settings.telegramChatId,
        tgCardHtml,
        { lang: settings.language, parseMode: 'HTML' }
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
        emailBody,
        settings.language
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
