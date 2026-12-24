import { google } from 'googleapis';
import { env } from '../../config/env.js';
import { PermanentProviderError, TransientProviderError } from '../../utils/errors.js';

export function createGoogleOAuthClient() {
  return new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_REDIRECT_URI || `${env.API_PUBLIC_URL}/api/oauth/gmail/callback`
  );
}

export function getGoogleAuthUrl(state) {
  const oauth2Client = createGoogleOAuthClient();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: [
      'https://www.googleapis.com/auth/gmail.send',
      'https://www.googleapis.com/auth/userinfo.email',
      'https://www.googleapis.com/auth/userinfo.profile',
    ],
    state,
  });
}

function encodeBase64Url(str) {
  return Buffer.from(str)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function buildMimeMessage({ from, to, cc, bcc, replyTo, subject, text, html, attachments = [] }) {
  const boundary = `sendpair_${Date.now().toString(16)}`;
  const altBoundary = `sendpair_alt_${Date.now().toString(16)}`;
  const encodedSubject = `=?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`;

  const headers = [
    `From: ${from}`,
    `To: ${to.join(', ')}`,
    ...(cc?.length ? [`Cc: ${cc.join(', ')}`] : []),
    ...(bcc?.length ? [`Bcc: ${bcc.join(', ')}`] : []),
    ...(replyTo ? [`Reply-To: ${replyTo}`] : []),
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
  ];

  const hasAttachments = attachments.length > 0;
  const parts = [];

  if (hasAttachments) {
    headers.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
    parts.push(`--${boundary}`);
  }

  if (html && text) {
    const contentHeader = `Content-Type: multipart/alternative; boundary="${altBoundary}"`;
    if (hasAttachments) {
      parts.push(contentHeader, '', `--${altBoundary}`);
    } else {
      headers.push(contentHeader);
      parts.push(`--${altBoundary}`);
    }
    parts.push(
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      Buffer.from(text, 'utf8').toString('base64'),
      `--${altBoundary}`,
      'Content-Type: text/html; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      Buffer.from(html, 'utf8').toString('base64'),
      `--${altBoundary}--`
    );
  } else if (html) {
    const block = [
      'Content-Type: text/html; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      Buffer.from(html, 'utf8').toString('base64'),
    ];
    if (hasAttachments) {
      parts.push(...block);
    } else {
      headers.push(block[0], block[1]);
      parts.push(block[3]);
    }
  } else {
    const block = [
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      Buffer.from(text || '', 'utf8').toString('base64'),
    ];
    if (hasAttachments) {
      parts.push(...block);
    } else {
      headers.push(block[0], block[1]);
      parts.push(block[3]);
    }
  }

  if (hasAttachments) {
    for (const att of attachments) {
      parts.push(
        `--${boundary}`,
        `Content-Type: ${att.contentType}; name="${att.filename}"`,
        'Content-Transfer-Encoding: base64',
        `Content-Disposition: attachment; filename="${att.filename}"`,
        '',
        att.content
      );
    }
    parts.push(`--${boundary}--`);
  }

  return encodeBase64Url([...headers, '', ...parts].join('\r\n'));
}

export class GmailOAuthProvider {
  constructor(mailbox, credentials) {
    this.mailbox = mailbox;
    this.credentials = { ...credentials };
    this.client = createGoogleOAuthClient();
    this.client.setCredentials({
      access_token: credentials.accessToken,
      refresh_token: credentials.refreshToken,
      expiry_date: credentials.expiryDate,
    });
  }

  async refreshAuthIfNeeded() {
    const expiry = this.credentials.expiryDate || 0;
    if (this.credentials.accessToken && expiry > Date.now() + 60_000) {
      return null;
    }
    if (!this.credentials.refreshToken) {
      throw new PermanentProviderError(
        'Gmail OAuth refresh token is missing. Please reconnect your Gmail account.',
        'GMAIL_TOKEN_MISSING'
      );
    }
    try {
      const { credentials } = await this.client.refreshAccessToken();
      this.credentials = {
        ...this.credentials,
        accessToken: credentials.access_token || this.credentials.accessToken,
        refreshToken: credentials.refresh_token || this.credentials.refreshToken,
        expiryDate: credentials.expiry_date || Date.now() + 3500_000,
      };
      this.client.setCredentials({
        access_token: this.credentials.accessToken,
        refresh_token: this.credentials.refreshToken,
        expiry_date: this.credentials.expiryDate,
      });
      return this.credentials;
    } catch (err) {
      const status = err?.response?.status;
      if (status === 400 || status === 401 || err?.message?.includes('invalid_grant')) {
        throw new PermanentProviderError(
          'Gmail OAuth authorization was revoked or expired. Please reconnect your Gmail account.',
          'GMAIL_AUTH_REVOKED'
        );
      }
      throw new TransientProviderError(
        `Failed to refresh Gmail OAuth token: ${err.message}`,
        'GMAIL_REFRESH_ERROR'
      );
    }
  }

  async verify() {
    await this.refreshAuthIfNeeded();
    return { ok: true };
  }

  async send(payload) {
    const updatedCredentials = await this.refreshAuthIfNeeded();
    const gmail = google.gmail({ version: 'v1', auth: this.client });

    const fromName = payload.fromName || this.mailbox.fromName || '';
    const from = fromName
      ? `"${fromName.replace(/"/g, '\\"')}" <${this.mailbox.fromEmail}>`
      : this.mailbox.fromEmail;

    const raw = buildMimeMessage({
      from,
      to: payload.to,
      cc: payload.cc,
      bcc: payload.bcc,
      replyTo: payload.replyTo || this.mailbox.replyTo || undefined,
      subject: payload.subject,
      text: payload.text,
      html: payload.html,
      attachments: payload.attachments,
    });

    try {
      const res = await gmail.users.messages.send({
        userId: 'me',
        requestBody: { raw },
      });
      return {
        providerMessageId: res.data?.id || null,
        providerResponse: `Gmail API 200 OK (thread ${res.data?.threadId || 'n/a'})`,
        updatedCredentials,
      };
    } catch (err) {
      const status = err?.code || err?.response?.status;
      const detail =
        err?.response?.data?.error?.message || err?.message || 'Permission denied';
      if (status === 401 || status === 403 || detail.includes('invalid_grant')) {
        throw new PermanentProviderError(
          `Gmail OAuth error (${status || 'auth'}): ${detail}`,
          'GMAIL_AUTH_REVOKED',
          String(status || 'auth')
        );
      }
      throw new TransientProviderError(
        `Gmail API send failed: ${err.message}`,
        'GMAIL_SEND_ERROR',
        status ? String(status) : undefined
      );
    }
  }
}
