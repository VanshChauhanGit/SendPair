import { Client } from '@microsoft/microsoft-graph-client';
import { env } from '../../config/env.js';
import { PermanentProviderError, TransientProviderError } from '../../utils/errors.js';

const GRAPH_SCOPE = 'offline_access User.Read Mail.Send';

export function getMicrosoftTokenUrl() {
  const tenant = env.MICROSOFT_TENANT_ID || 'common';
  return `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`;
}

export function getMicrosoftAuthUrl(state) {
  const tenant = env.MICROSOFT_TENANT_ID || 'common';
  const redirectUri =
    env.MICROSOFT_REDIRECT_URI || `${env.API_PUBLIC_URL}/api/oauth/outlook/callback`;
  const params = new URLSearchParams({
    client_id: env.MICROSOFT_CLIENT_ID,
    response_type: 'code',
    redirect_uri: redirectUri,
    response_mode: 'query',
    scope: GRAPH_SCOPE,
    prompt: 'consent',
    state,
  });
  return `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize?${params.toString()}`;
}

export async function exchangeMicrosoftCode(code) {
  const redirectUri =
    env.MICROSOFT_REDIRECT_URI || `${env.API_PUBLIC_URL}/api/oauth/outlook/callback`;
  const body = new URLSearchParams({
    client_id: env.MICROSOFT_CLIENT_ID,
    client_secret: env.MICROSOFT_CLIENT_SECRET,
    code,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
    scope: GRAPH_SCOPE,
  });

  const res = await fetch(getMicrosoftTokenUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error_description || data.error || 'Microsoft token exchange failed');
  }
  return data;
}

export class OutlookOAuthProvider {
  constructor(mailbox, credentials) {
    this.mailbox = mailbox;
    this.credentials = { ...credentials };
  }

  async refreshAuthIfNeeded() {
    const expiry = this.credentials.expiryDate || 0;
    if (this.credentials.accessToken && expiry > Date.now() + 60_000) {
      return null;
    }
    if (!this.credentials.refreshToken) {
      throw new PermanentProviderError(
        'Outlook OAuth refresh token is missing. Please reconnect your Microsoft account.',
        'OUTLOOK_TOKEN_MISSING'
      );
    }

    const body = new URLSearchParams({
      client_id: env.MICROSOFT_CLIENT_ID,
      client_secret: env.MICROSOFT_CLIENT_SECRET,
      refresh_token: this.credentials.refreshToken,
      grant_type: 'refresh_token',
      scope: GRAPH_SCOPE,
    });

    const res = await fetch(getMicrosoftTokenUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 400 || res.status === 401 || data.error === 'invalid_grant') {
        throw new PermanentProviderError(
          'Outlook OAuth authorization expired or was revoked. Please reconnect your Microsoft account.',
          'OUTLOOK_AUTH_REVOKED'
        );
      }
      throw new TransientProviderError(
        `Failed to refresh Outlook OAuth token: ${data.error_description || res.statusText}`,
        'OUTLOOK_REFRESH_ERROR'
      );
    }

    this.credentials = {
      ...this.credentials,
      accessToken: data.access_token,
      refreshToken: data.refresh_token || this.credentials.refreshToken,
      expiryDate: Date.now() + (Number(data.expires_in) || 3500) * 1000,
    };

    return this.credentials;
  }

  async verify() {
    await this.refreshAuthIfNeeded();
    return { ok: true };
  }

  async send(payload) {
    const updatedCredentials = await this.refreshAuthIfNeeded();
    const client = Client.init({
      authProvider: (done) => done(null, this.credentials.accessToken),
    });

    const message = {
      subject: payload.subject,
      body: {
        contentType: payload.html ? 'HTML' : 'Text',
        content: payload.html || payload.text || '',
      },
      toRecipients: payload.to.map((address) => ({ emailAddress: { address } })),
      ccRecipients: (payload.cc || []).map((address) => ({ emailAddress: { address } })),
      bccRecipients: (payload.bcc || []).map((address) => ({ emailAddress: { address } })),
      ...(payload.replyTo || this.mailbox.replyTo
        ? {
            replyTo: [{ emailAddress: { address: payload.replyTo || this.mailbox.replyTo } }],
          }
        : {}),
      ...(payload.attachments?.length
        ? {
            attachments: payload.attachments.map((att) => ({
              '@odata.type': '#microsoft.graph.fileAttachment',
              name: att.filename,
              contentType: att.contentType,
              contentBytes: att.content,
            })),
          }
        : {}),
    };

    try {
      await client.api('/me/sendMail').post({ message, saveToSentItems: true });
      return {
        providerMessageId: `msgraph_${Date.now()}`,
        providerResponse: 'Microsoft Graph 202 Accepted',
        updatedCredentials,
      };
    } catch (err) {
      const status = err?.statusCode;
      if (status === 401 || status === 403) {
        throw new PermanentProviderError(
          'Outlook OAuth permission denied or token revoked. Please reconnect your Microsoft account.',
          'OUTLOOK_AUTH_REVOKED',
          String(status)
        );
      }
      throw new TransientProviderError(
        `Microsoft Graph send failed: ${err.message}`,
        'OUTLOOK_SEND_ERROR',
        status ? String(status) : undefined
      );
    }
  }
}
