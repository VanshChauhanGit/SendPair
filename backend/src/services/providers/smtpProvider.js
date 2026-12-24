import nodemailer from 'nodemailer';
import { PermanentProviderError, TransientProviderError } from '../../utils/errors.js';

export function normalizeAppPassword(password = '', host = '') {
  const trimmed = String(password).trim();
  const compact = trimmed.replace(/\s+/g, '');
  // Automatically strip spaces from 16-char Google/Yahoo/iCloud/Zoho App Passwords
  if (/^[a-zA-Z0-9]{16}$/.test(compact) && trimmed.includes(' ')) {
    return compact;
  }
  if (
    /^[a-zA-Z]{4}-[a-zA-Z]{4}-[a-zA-Z]{4}-[a-zA-Z]{4}$/.test(trimmed) &&
    host.includes('me.com')
  ) {
    return trimmed;
  }
  return trimmed;
}

export function translateSmtpError(err) {
  const code = err?.code || '';
  const responseCode = err?.responseCode;
  const rawMessage = err?.message || 'SMTP error';

  if (responseCode === 535 || code === 'EAUTH') {
    return new PermanentProviderError(
      'Authentication failed (535). Double-check your username and password. For Gmail, Yahoo, iCloud, or Zoho with 2FA enabled, use a 16-character App Password instead of your regular password.',
      'SMTP_AUTH_FAILED',
      code || String(responseCode)
    );
  }

  if (responseCode === 534 || responseCode === 530) {
    return new PermanentProviderError(
      'SMTP server rejected login method (530/534). Enable SMTP AUTH or switch to an App Password / OAuth.',
      'SMTP_AUTH_REJECTED',
      String(responseCode)
    );
  }

  if (code === 'ETIMEDOUT' || code === 'ESOCKET') {
    return new TransientProviderError(
      'Connection timed out. Verify the SMTP host and port (try 587 with STARTTLS or 465 with SSL/TLS).',
      'SMTP_TIMEOUT',
      code
    );
  }

  if (code === 'ECONNECTION' || code === 'ECONNREFUSED' || code === 'ENOTFOUND') {
    return new TransientProviderError(
      `Could not reach the SMTP server (${code}). Check the hostname and port number.`,
      'SMTP_CONNECTION_FAILED',
      code
    );
  }

  if (responseCode === 421 || responseCode === 450 || responseCode === 451 || responseCode === 452) {
    return new TransientProviderError(
      `SMTP server temporarily deferred delivery (${responseCode}): ${rawMessage}`,
      'SMTP_DEFERRED',
      String(responseCode)
    );
  }

  if (responseCode && responseCode >= 500) {
    return new PermanentProviderError(
      `SMTP server rejected the message (${responseCode}): ${rawMessage}`,
      'SMTP_REJECTED',
      String(responseCode)
    );
  }

  return new TransientProviderError(
    `SMTP delivery failed: ${rawMessage}`,
    'SMTP_ERROR',
    code || (responseCode ? String(responseCode) : undefined)
  );
}

function buildTransporter(smtpMeta, credentials) {
  const host = smtpMeta.host;
  const port = Number(smtpMeta.port) || 587;
  const secure = Boolean(smtpMeta.secure) || port === 465;
  const user = credentials.username || smtpMeta.username;
  const pass = normalizeAppPassword(credentials.password, host);

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
    tls: {
      rejectUnauthorized: smtpMeta.rejectUnauthorized !== false,
    },
  });
}

export class SmtpProvider {
  constructor(mailbox, credentials) {
    this.mailbox = mailbox;
    this.credentials = credentials;
    this.transporter = buildTransporter(mailbox.smtpMeta, credentials);
  }

  async refreshAuthIfNeeded() {
    return null;
  }

  async verify() {
    try {
      await this.transporter.verify();
      return { ok: true };
    } catch (err) {
      throw translateSmtpError(err);
    }
  }

  async send(payload) {
    try {
      const fromName = payload.fromName || this.mailbox.fromName || '';
      const from = fromName
        ? `"${fromName.replace(/"/g, '\\"')}" <${this.mailbox.fromEmail}>`
        : this.mailbox.fromEmail;

      const info = await this.transporter.sendMail({
        from,
        to: payload.to,
        cc: payload.cc?.length ? payload.cc : undefined,
        bcc: payload.bcc?.length ? payload.bcc : undefined,
        replyTo: payload.replyTo || this.mailbox.replyTo || undefined,
        subject: payload.subject,
        text: payload.text || undefined,
        html: payload.html || undefined,
        attachments: payload.attachments?.map((att) => ({
          filename: att.filename,
          content: Buffer.from(att.content, 'base64'),
          contentType: att.contentType,
        })),
      });

      return {
        providerMessageId: info.messageId || null,
        providerResponse: info.response || '250 OK',
        updatedCredentials: null,
      };
    } catch (err) {
      throw translateSmtpError(err);
    }
  }
}
