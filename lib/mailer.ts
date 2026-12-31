import 'server-only';

import nodemailer from 'nodemailer';
import { createFormatter, createTranslator } from 'next-intl';

import { formats } from '@/i18n/formats';
import { defaultLocale, isLocale, timeZone } from '@/i18n/config';
import en from '@/messages/en.json';
import vi from '@/messages/vi.json';

// Stored with a failed email. The dashboard translates them under `mail.errors`.
export const mailErrors = ['config', 'link', 'auth', 'recipient', 'send'] as const;
export type MailErrorCode = (typeof mailErrors)[number];

export class MailError extends Error {
  constructor(readonly code: MailErrorCode) { super(code); }
}

export function mailErrorCode(error: unknown): MailErrorCode {
  if (error instanceof MailError) return error.code;
  if (error && typeof error === 'object' && 'code' in error && error.code === 'EAUTH') return 'auth';
  return 'send';
}

/** Emails are sent outside the reader's request, so their language comes from the record. */
export function mailLanguage(value: string | null) {
  const locale = isLocale(value) ? value : defaultLocale;
  return {
    locale,
    t: createTranslator({ locale, messages: locale === 'en' ? en : vi, namespace: 'mail' }),
    format: createFormatter({ locale, timeZone, formats }),
  };
}

export function mailLink(path: string, base = process.env.ADMIN_APP_URL) {
  const origin = base && URL.canParse(base) ? new URL(base) : null;
  if (!origin || (origin.protocol !== 'https:' && !(origin.protocol === 'http:' && origin.hostname === 'localhost'))) {
    throw new MailError('link');
  }
  return new URL(path, origin).href;
}

export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** `body` is trusted HTML. Escape every value placed in it. */
export function mailPage({ locale, heading, body, action, footer }: {
  locale: string;
  heading: string;
  body: string;
  action?: { href: string; label: string };
  footer: string;
}) {
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;background:#f3f5f9;color:#17191f;font:16px/1.5 -apple-system,'Segoe UI',Roboto,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #dfe3eb;border-radius:12px">
<tr><td style="padding:28px 24px">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3">${escapeHtml(heading)}</h1>
${body}
${action ? `<p style="margin:24px 0 0"><a href="${escapeHtml(action.href)}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#2456d6;color:#ffffff;font-weight:600;text-decoration:none">${escapeHtml(action.label)}</a></p>` : ''}
</td></tr></table>
<p style="max-width:560px;margin:16px 0 0;font-size:13px;color:#5b6270">${escapeHtml(footer)}</p>
</td></tr></table></body></html>`;
}

export async function sendMail({ to, fromName, messageId, ...content }: {
  /** Defaults to the platform's own address. */
  to?: string;
  fromName: string;
  /** Stable for each email, so a repeat after a lost reply is recognizable as the same message. */
  messageId: string;
  subject: string;
  text: string;
  html: string;
}) {
  const gmail = process.env.GMAIL_ADDRESS?.trim();
  const password = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '');
  if (!gmail || !/^[a-z\d._%+-]+@(?:gmail|googlemail)\.com$/i.test(gmail) || !password) throw new MailError('config');
  // The browser tests catch mail on their own computer instead of sending it.
  const testPort = Number(process.env.TEST_SMTP_PORT);
  const smtp = nodemailer.createTransport({
    ...(testPort
      ? { host: 'localhost', port: testPort, secure: false, ignoreTLS: true }
      : { host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: gmail, pass: password } }),
    dnsTimeout: 5_000,
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 10_000,
  });
  const sent = await smtp.sendMail({
    ...content,
    from: { name: fromName, address: gmail },
    to: { name: '', address: to ?? gmail },
    messageId: `<${messageId}@${gmail.split('@')[1]}>`,
  });
  if (sent.accepted.length === 0) throw new MailError('recipient');
  return sent.messageId;
}
