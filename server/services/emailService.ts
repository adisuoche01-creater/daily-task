import net from 'node:net';
import nodemailer from 'nodemailer';

export interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  to: string;
}

export interface EmailSendResult {
  ok: boolean;
  message: string;
  error?: string;
}

function isBlockedHost(host: string): boolean {
  const normalized = host.trim().toLowerCase();
  if (!normalized) return true;
  if (
    normalized === 'localhost' ||
    normalized.endsWith('.localhost') ||
    normalized.endsWith('.local') ||
    normalized === 'metadata.google.internal'
  ) {
    return true;
  }

  const ipType = net.isIP(normalized);
  if (ipType === 4) {
    const parts = normalized.split('.').map(Number);
    const [a, b] = parts;
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  } else if (ipType === 6) {
    if (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe80')
    ) {
      return true;
    }
  }
  return false;
}

export function inferMailServer(email: string): { host: string; port: number; secure: boolean } | null {
  const domain = email.trim().toLowerCase().split('@')[1] ?? '';
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    return { host: 'smtp.gmail.com', port: 587, secure: false };
  }
  if (domain === 'outlook.com' || domain === 'hotmail.com' || domain === 'live.com' || domain === 'office365.com') {
    return { host: 'smtp.office365.com', port: 587, secure: false };
  }
  if (domain === 'yahoo.com' || domain === 'ymail.com') {
    return { host: 'smtp.mail.yahoo.com', port: 465, secure: true };
  }
  if (domain === 'icloud.com' || domain === 'me.com' || domain === 'mac.com') {
    return { host: 'smtp.mail.me.com', port: 587, secure: false };
  }
  return null;
}

export async function sendEmailNotification(
  config: EmailConfig,
  subject: string,
  textBody: string,
  lang: 'en' | 'am' = 'en'
): Promise<EmailSendResult> {
  const user = config.user.trim();
  const to = config.to.trim();
  const inferred = !config.host.trim() && user ? inferMailServer(user) : null;
  const host = (config.host.trim() || inferred?.host || '').trim();
  const from = (config.from || config.user).trim();

  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return {
      ok: false,
      message:
        lang === 'am'
          ? 'እባክዎ ትክክለኛ የመቀበያ ኢሜይል አድራሻ ያስገቡ።'
          : 'Please enter a valid recipient email address.',
      error: 'INVALID_RECIPIENT',
    };
  }

  const isGmail =
    host.toLowerCase().includes('gmail.com') ||
    host.toLowerCase().includes('googlemail.com') ||
    /@(gmail|googlemail)\.com$/i.test(user);
  // Google displays 16-char App Passwords with spaces ("xxxx xxxx xxxx xxxx"); strip them for SMTP AUTH
  const pass = isGmail ? config.pass.replace(/\s+/g, '') : config.pass.trim();

  if (!host || !user || !pass) {
    return {
      ok: false,
      message:
        lang === 'am'
          ? 'የኢሜይል መላኪያ መረጃ አልተሞላም። እባክዎ የላኪ ኢሜይል እና 16-ፊደል Gmail App Password ያስገቡ።'
          : 'Email sender credentials are not set up yet. Open Mail Sender Setup and enter your sender email and 16-character App Password.',
      error: 'MISSING_EMAIL_CONFIG',
    };
  }

  if (isBlockedHost(host)) {
    return {
      ok: false,
      message:
        lang === 'am'
          ? 'የኢሜይል ሰርቨር ትክክለኛ የሕዝብ ሰርቨር መሆን አለበት።'
          : 'Mail server must be a public email server hostname.',
      error: 'BLOCKED_EMAIL_HOST',
    };
  }

  const rawPort = inferred ? inferred.port : config.port;
  const port = Number.isInteger(rawPort) && rawPort >= 1 && rawPort <= 65535 ? rawPort : 587;
  const secure = port === 465 ? true : port === 587 ? false : inferred ? inferred.secure : config.secure;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS: !secure && port === 587,
    auth: {
      user,
      pass,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 12_000,
    tls: {
      rejectUnauthorized: true,
    },
  });

  try {
    await transporter.sendMail({
      from,
      to,
      subject: subject.slice(0, 200),
      text: textBody,
    });
    return {
      ok: true,
      message: lang === 'am' ? `ኢሜይል ወደ ${to} በተሳካ ሁኔታ ተልኳል።` : `Email delivered to ${to}.`,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Email delivery failed';
    const isAuthError = /535|BadCredentials|Invalid login|EAUTH|Username and Password not accepted/i.test(rawMsg);
    const isAppPassRequired = /Application-specific password|WebLoginRequired|534/i.test(rawMsg);
    let friendly: string;

    if (isGmail && (isAuthError || isAppPassRequired)) {
      friendly =
        lang === 'am'
          ? 'Gmail መደበኛ የይለፍ ቃልዎን አይቀበልም (535 BadCredentials)። 2-Step Verification ያብሩ፣ ከዚያ myaccount.google.com/apppasswords ላይ 16-ፊደል Google App Password ፈጥረው ያለ ክፍተት እዚህ ያስገቡ።'
          : 'Gmail rejected your login (535 BadCredentials). Regular Gmail passwords do not work for SMTP. Turn on 2-Step Verification, create a 16-character App Password at myaccount.google.com/apppasswords, and paste it here (spaces are removed automatically).';
    } else if (isAuthError) {
      friendly =
        lang === 'am'
          ? 'የኢሜይል መግቢያ አልተሳካም። እባክዎ የላኪ ኢሜይል እና App Password ትክክል መሆናቸውን ያረጋግጡ።'
          : 'Could not sign in to your mail server. Please verify the sender email and App Password.';
    } else {
      friendly =
        lang === 'am'
          ? 'ኢሜይል መላክ አልተሳካም። እባክዎ የላኪ ኢሜይል፣ App Password እና የኢንተርኔት ግንኙነትዎን ያረጋግጡ።'
          : 'Could not send email. Please check the sender email, App Password, and network connection.';
    }

    return {
      ok: false,
      message: friendly,
      error: rawMsg.replace(/AUTH\s+.*/i, 'AUTH [REDACTED]').slice(0, 300),
    };
  } finally {
    transporter.close();
  }
}
