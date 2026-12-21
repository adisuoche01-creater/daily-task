export interface TelegramSendResult {
  ok: boolean;
  message: string;
  error?: string;
}

const BOT_TOKEN_PATTERN = /^\d{5,20}:[A-Za-z0-9_-]{20,80}$/;

function redactToken(text: string, token: string): string {
  if (!token) return text;
  return text.split(token).join('[REDACTED]');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function explainTelegramError(
  status: number,
  description: string,
  lang: 'en' | 'am'
): string {
  const low = description.toLowerCase();
  if (status === 401 || low.includes('unauthorized')) {
    return lang === 'am'
      ? 'Bot Token ትክክል አይደለም ወይም ተሰርዟል። @BotFather ላይ ትክክለኛውን Token ኮፒ አድርገው ያስገቡ።'
      : 'Invalid or revoked Bot Token (401). Copy the exact token from @BotFather into Settings.';
  }
  if (low.includes('chat not found')) {
    return lang === 'am'
      ? "Chat ID አልተገኘም (chat not found)። መጀመሪያ Telegram ላይ ቦትዎን ከፍተው 'Start' (/start) ይጫኑና እንደገና ይሞክሩ።"
      : 'Chat not found (400). Open your bot in Telegram, press Start (/start), and check your Chat ID.';
  }
  if (status === 403 || low.includes('blocked')) {
    return lang === 'am'
      ? 'ቦቱ በእርስዎ Telegram ተዘግቷል። Unblock አድርገው /start ይላኩ።'
      : 'Bot was blocked by the user (403). Unblock your bot in Telegram and send /start.';
  }
  return description || `Telegram HTTP ${status}`;
}

export function formatTelegramTaskCard(
  task: { title: string; dueDate: string; dueTime: string; recurrence: string; description?: string },
  message: string,
  lang: 'en' | 'am' = 'en'
): string {
  const brand =
    lang === 'am'
      ? 'አውቶማቲክ ተደጋጋሚ የዕለት ተግባር ማሳሰቢያ ሲስተም'
      : 'Automated Repeated Daily Task Reminder System';
  const recLabels: Record<'en' | 'am', Record<string, string>> = {
    en: { daily: 'Daily', weekdays: 'Weekdays', weekly: 'Weekly', monthly: 'Monthly', none: 'Once' },
    am: { daily: 'በየቀኑ', weekdays: 'የስራ ቀናት', weekly: 'በየሳምንቱ', monthly: 'በየወሩ', none: 'አንድ ጊዜ' },
  };
  const recText = recLabels[lang][task.recurrence] ?? task.recurrence;
  const lines = [
    `<b>${escapeHtml(brand)}</b>`,
    '',
    `<b>${escapeHtml(message)}</b>`,
    '',
    `<b>${lang === 'am' ? 'ተግባር' : 'Task'}:</b> ${escapeHtml(task.title)}`,
    `<b>${lang === 'am' ? 'ሰዓት' : 'Schedule'}:</b> ${escapeHtml(`${task.dueDate} · ${task.dueTime}`)}`,
    `<b>${lang === 'am' ? 'ድግግሞሽ' : 'Repeat'}:</b> ${escapeHtml(recText)}`,
  ];
  if (task.description?.trim()) {
    lines.push(
      `<b>${lang === 'am' ? 'ዝርዝር' : 'Notes'}:</b> ${escapeHtml(task.description.trim())}`
    );
  }
  return lines.join('\n');
}

export async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  text: string,
  options: { lang?: 'en' | 'am'; parseMode?: 'HTML' } = {}
): Promise<TelegramSendResult> {
  const lang = options.lang ?? 'en';
  const token = botToken.trim();
  const targetChatId = chatId.trim();

  if (!token || !targetChatId) {
    return {
      ok: false,
      message:
        lang === 'am'
          ? 'Telegram Bot Token ወይም Chat ID አልተሞላም።'
          : 'Telegram Bot Token or Chat ID is not configured.',
      error: 'MISSING_CREDENTIALS',
    };
  }

  if (!BOT_TOKEN_PATTERN.test(token)) {
    return {
      ok: false,
      message:
        lang === 'am'
          ? 'የ Telegram Bot Token ቅርጽ ትክክል አይደለም። ከ @BotFather በቀጥታ ኮፒ ያድርጉ።'
          : 'Telegram Bot Token format is invalid.',
      error: 'INVALID_TOKEN_FORMAT',
    };
  }

  if (!/^-?\d{4,20}$|^@[A-Za-z0-9_]{5,64}$/.test(targetChatId)) {
    return {
      ok: false,
      message:
        lang === 'am'
          ? 'Telegram Chat ID ቁጥር ወይም @username መሆን አለበት።'
          : 'Telegram Chat ID must be a numeric ID or @username.',
      error: 'INVALID_CHAT_ID',
    };
  }

  const endpoint = `https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`;
  const payload: Record<string, unknown> = {
    chat_id: targetChatId,
    text: text.slice(0, 4000),
    disable_web_page_preview: true,
  };
  if (options.parseMode) {
    payload.parse_mode = options.parseMode;
  }

  let lastErr = '';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; description?: string }
        | null;

      if (!response.ok || !data?.ok) {
        const rawDesc = redactToken(
          data?.description || `Telegram API returned HTTP ${response.status}`,
          token
        );
        const explained = explainTelegramError(response.status, rawDesc, lang);
        return {
          ok: false,
          message: explained,
          error: rawDesc,
        };
      }

      return {
        ok: true,
        message:
          lang === 'am'
            ? `መልእክት ወደ Telegram (${targetChatId}) በተሳካ ሁኔታ ተልኳል።`
            : `Telegram message delivered to ${targetChatId}.`,
      };
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Network error';
      lastErr =
        err instanceof Error && err.name === 'AbortError'
          ? lang === 'am'
            ? 'Telegram ምላሽ አልሰጠም (ጊዜው አልፏል)።'
            : 'Telegram request timed out after 12 seconds.'
          : redactToken(rawMsg, token);
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 700));
        continue;
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    ok: false,
    message:
      lang === 'am'
        ? `Telegram ጋር መገናኘት አልተቻለም (${lastErr})። ኢንተርኔትዎን ያረጋግጡ።`
        : `Failed to reach Telegram API (${lastErr}).`,
    error: lastErr,
  };
}

export interface DiscoveredChat {
  chatId: string;
  label: string;
  sample: string;
}

export async function findTelegramChatIds(
  botToken: string,
  lang: 'en' | 'am' = 'en'
): Promise<{
  ok: boolean;
  chats: DiscoveredChat[];
  message: string;
}> {
  const token = botToken.trim();
  if (!BOT_TOKEN_PATTERN.test(token)) {
    return {
      ok: false,
      chats: [],
      message:
        lang === 'am'
          ? 'የ Telegram Bot Token ቅርጽ ትክክል አይደለም። ከ @BotFather በቀጥታ ኮፒ ያድርጉ።'
          : 'Invalid Telegram Bot Token format. Copy the token directly from @BotFather.',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  try {
    const endpoint = `https://api.telegram.org/bot${encodeURIComponent(token)}/getUpdates?limit=25`;
    const response = await fetch(endpoint, { signal: controller.signal });
    const data = (await response.json().catch(() => null)) as {
      ok?: boolean;
      description?: string;
      result?: Array<{
        message?: {
          text?: string;
          chat?: {
            id?: number;
            title?: string;
            first_name?: string;
            last_name?: string;
            username?: string;
          };
        };
      }>;
    } | null;

    if (!response.ok || !data?.ok) {
      const rawDesc = redactToken(
        data?.description || `Telegram API returned HTTP ${response.status}`,
        token
      );
      return {
        ok: false,
        chats: [],
        message: explainTelegramError(response.status, rawDesc, lang),
      };
    }

    const seen = new Set<string>();
    const chats: DiscoveredChat[] = [];
    for (const upd of [...(data.result ?? [])].reverse()) {
      const chat = upd.message?.chat;
      if (!chat?.id) continue;
      const chatId = String(chat.id);
      if (seen.has(chatId)) continue;
      seen.add(chatId);
      const name =
        chat.title ||
        [chat.first_name, chat.last_name].filter(Boolean).join(' ') ||
        (chat.username ? `@${chat.username}` : 'Telegram Chat');
      chats.push({
        chatId,
        label: `${name} (${chatId})`,
        sample: (upd.message?.text ?? '').slice(0, 40),
      });
    }

    if (chats.length === 0) {
      return {
        ok: false,
        chats: [],
        message:
          lang === 'am'
            ? "ምንም መልእክት አልተገኘም። መጀመሪያ Telegram ላይ ለቦትዎ 'Hi' ወይም /start ይላኩና እንደገና ይሞክሩ።"
            : 'No messages found yet. Open Telegram, send "Hi" to your bot, then click Find Chat ID again.',
      };
    }

    return {
      ok: true,
      chats,
      message: lang === 'am' ? `${chats.length} Chat ID ተገኝቷል።` : `Found ${chats.length} chat(s).`,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Network error';
    return {
      ok: false,
      chats: [],
      message:
        lang === 'am'
          ? `Telegram ጋር መገናኘት አልተቻለም (${redactToken(rawMsg, token)})።`
          : redactToken(rawMsg, token),
    };
  } finally {
    clearTimeout(timeout);
  }
}
