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

export async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  text: string
): Promise<TelegramSendResult> {
  const token = botToken.trim();
  const targetChatId = chatId.trim();

  if (!token || !targetChatId) {
    return {
      ok: false,
      message: 'Telegram Bot Token or Chat ID is not configured.',
      error: 'MISSING_CREDENTIALS',
    };
  }

  if (!BOT_TOKEN_PATTERN.test(token)) {
    return {
      ok: false,
      message: 'Telegram Bot Token format is invalid.',
      error: 'INVALID_TOKEN_FORMAT',
    };
  }

  if (!/^-?\d{4,20}$|^@[A-Za-z0-9_]{5,64}$/.test(targetChatId)) {
    return {
      ok: false,
      message: 'Telegram Chat ID must be a numeric ID or @username.',
      error: 'INVALID_CHAT_ID',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const endpoint = `https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: targetChatId,
        text: text.slice(0, 4000),
      }),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => null)) as
      | { ok?: boolean; description?: string }
      | null;

    if (!response.ok || !data?.ok) {
      const description = redactToken(
        data?.description || `Telegram API returned HTTP ${response.status}`,
        token
      );
      return {
        ok: false,
        message: 'Failed to deliver Telegram message.',
        error: description,
      };
    }

    return {
      ok: true,
      message: 'Telegram message delivered.',
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Network error';
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? 'Telegram request timed out after 10 seconds.'
        : redactToken(rawMsg, token);
    return {
      ok: false,
      message: 'Failed to reach Telegram API.',
      error: message,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export interface DiscoveredChat {
  chatId: string;
  label: string;
  sample: string;
}

export async function findTelegramChatIds(botToken: string): Promise<{
  ok: boolean;
  chats: DiscoveredChat[];
  message: string;
}> {
  const token = botToken.trim();
  if (!BOT_TOKEN_PATTERN.test(token)) {
    return {
      ok: false,
      chats: [],
      message: 'Invalid Telegram Bot Token format. Copy the token directly from @BotFather.',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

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
      return {
        ok: false,
        chats: [],
        message: redactToken(
          data?.description || `Telegram API returned HTTP ${response.status}`,
          token
        ),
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
          'No messages found yet. Open Telegram, send "Hi" to your bot, then click Find Chat ID again.',
      };
    }

    return {
      ok: true,
      chats,
      message: `Found ${chats.length} chat(s).`,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Network error';
    return {
      ok: false,
      chats: [],
      message: redactToken(rawMsg, token),
    };
  } finally {
    clearTimeout(timeout);
  }
}

