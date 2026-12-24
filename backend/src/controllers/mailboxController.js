import { z } from 'zod';
import { google } from 'googleapis';
import { Client } from '@microsoft/microsoft-graph-client';
import { Mailbox } from '../models/index.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { decryptSecret, encryptSecret, signOAuthState, verifyOAuthState } from '../utils/crypto.js';
import { detectSmtpSettings } from '../services/providers/smtpAutoDetect.js';
import { SmtpProvider, normalizeAppPassword } from '../services/providers/smtpProvider.js';
import { createGoogleOAuthClient, getGoogleAuthUrl } from '../services/providers/gmailOAuthProvider.js';
import { exchangeMicrosoftCode, getMicrosoftAuthUrl } from '../services/providers/outlookOAuthProvider.js';
import { createProviderAdapter } from '../services/providers/index.js';

export const createSmtpMailboxSchema = z.object({
  label: z.string().trim().min(1, 'Label is required').max(100),
  fromEmail: z.string().trim().email('Valid sender email is required').toLowerCase(),
  fromName: z.string().trim().max(120).optional().default(''),
  replyTo: z.string().trim().email().toLowerCase().optional().or(z.literal('')).default(''),
  host: z.string().trim().min(1, 'SMTP host is required'),
  port: z.coerce.number().int().min(1).max(65535).default(587),
  secure: z.boolean().optional().default(false),
  authType: z.enum(['password', 'app_password']).optional().default('password'),
  username: z.string().trim().min(1, 'SMTP username is required'),
  password: z.string().min(1, 'SMTP password is required'),
  rejectUnauthorized: z.boolean().optional().default(true),
  dailyLimit: z.coerce.number().int().min(1).max(100000).optional().default(500),
  isDefault: z.boolean().optional().default(false),
});

export const updateMailboxSchema = z.object({
  label: z.string().trim().min(1).max(100).optional(),
  fromName: z.string().trim().max(120).optional(),
  replyTo: z.string().trim().email().toLowerCase().optional().or(z.literal('')),
  dailyLimit: z.coerce.number().int().min(1).max(100000).optional(),
  status: z.enum(['active', 'paused']).optional(),
  host: z.string().trim().min(1).optional(),
  port: z.coerce.number().int().min(1).max(65535).optional(),
  secure: z.boolean().optional(),
  username: z.string().trim().min(1).optional(),
  password: z.string().min(1).optional(),
  rejectUnauthorized: z.boolean().optional(),
});

export const testSendSchema = z.object({
  to: z.string().trim().email('Enter a valid recipient email'),
});

export async function getOAuthAvailability(req, res) {
  res.json({
    gmail: env.isGoogleOAuthEnabled,
    outlook: env.isMicrosoftOAuthEnabled,
  });
}

export async function detectSmtp(req, res) {
  const email = String(req.query.email || '').trim().toLowerCase();
  const result = await detectSmtpSettings(email);
  res.json({
    ...result,
    oauthAvailable: {
      gmail: env.isGoogleOAuthEnabled,
      outlook: env.isMicrosoftOAuthEnabled,
    },
  });
}

export async function listMailboxes(req, res) {
  const mailboxes = await Mailbox.find({ workspaceId: req.workspace._id }).sort({
    isDefault: -1,
    createdAt: -1,
  });
  res.json({ mailboxes });
}

export async function createSmtpMailbox(req, res) {
  const data = req.body;
  const cleanPassword = normalizeAppPassword(data.password, data.host);
  const secure = Boolean(data.secure) || Number(data.port) === 465;

  const tempMailbox = {
    fromEmail: data.fromEmail,
    fromName: data.fromName,
    replyTo: data.replyTo,
    smtpMeta: {
      host: data.host,
      port: Number(data.port),
      secure,
      authType: data.authType,
      username: data.username,
      rejectUnauthorized: data.rejectUnauthorized !== false,
    },
  };

  // Verify live SMTP connection before saving
  const provider = new SmtpProvider(tempMailbox, {
    username: data.username,
    password: cleanPassword,
  });
  await provider.verify();

  const existingCount = await Mailbox.countDocuments({ workspaceId: req.workspace._id });
  const shouldBeDefault = existingCount === 0 || Boolean(data.isDefault);

  if (shouldBeDefault) {
    await Mailbox.updateMany(
      { workspaceId: req.workspace._id, isDefault: true },
      { $set: { isDefault: false } }
    );
  }

  const encryptedCredentials = encryptSecret({
    username: data.username,
    password: cleanPassword,
  });

  const mailbox = await Mailbox.create({
    workspaceId: req.workspace._id,
    label: data.label,
    provider: 'smtp',
    fromEmail: data.fromEmail,
    fromName: data.fromName,
    replyTo: data.replyTo,
    isDefault: shouldBeDefault,
    smtpMeta: tempMailbox.smtpMeta,
    encryptedCredentials,
    status: 'active',
    dailyLimit: data.dailyLimit,
    lastVerifiedAt: new Date(),
    lastError: null,
  });

  res.status(201).json({ mailbox: mailbox.toSafeJSON() });
}

export async function updateMailbox(req, res) {
  const mailbox = await Mailbox.findOne({
    _id: req.params.id,
    workspaceId: req.workspace._id,
  }).select('+encryptedCredentials');

  if (!mailbox) {
    throw new AppError('Mailbox not found', 404, 'NOT_FOUND');
  }

  const { label, fromName, replyTo, dailyLimit, status, host, port, secure, username, password, rejectUnauthorized } = req.body;

  if (label !== undefined) mailbox.label = label;
  if (fromName !== undefined) mailbox.fromName = fromName;
  if (replyTo !== undefined) mailbox.replyTo = replyTo;
  if (dailyLimit !== undefined) mailbox.dailyLimit = dailyLimit;
  if (status !== undefined) mailbox.status = status;

  const isSmtpCredentialUpdate =
    mailbox.provider === 'smtp' &&
    (host !== undefined || port !== undefined || secure !== undefined || username !== undefined || password !== undefined || rejectUnauthorized !== undefined);

  if (isSmtpCredentialUpdate) {
    const existingCreds = decryptSecret(mailbox.encryptedCredentials, { parseJson: true });
    const nextPort = port !== undefined ? Number(port) : mailbox.smtpMeta.port;
    const nextHost = host !== undefined ? host : mailbox.smtpMeta.host;
    const nextSecure = secure !== undefined ? secure : nextPort === 465 ? true : mailbox.smtpMeta.secure;
    const nextUser = username !== undefined ? username : existingCreds.username;
    const nextPass = password !== undefined ? normalizeAppPassword(password, nextHost) : existingCreds.password;
    const nextReject = rejectUnauthorized !== undefined ? rejectUnauthorized : mailbox.smtpMeta.rejectUnauthorized;

    const nextMeta = {
      ...mailbox.smtpMeta.toObject(),
      host: nextHost,
      port: nextPort,
      secure: nextSecure,
      username: nextUser,
      rejectUnauthorized: nextReject,
    };

    const verifier = new SmtpProvider(
      { fromEmail: mailbox.fromEmail, smtpMeta: nextMeta },
      { username: nextUser, password: nextPass }
    );
    await verifier.verify();

    mailbox.smtpMeta = nextMeta;
    mailbox.encryptedCredentials = encryptSecret({ username: nextUser, password: nextPass });
    mailbox.status = 'active';
    mailbox.lastVerifiedAt = new Date();
    mailbox.lastError = null;
  }

  await mailbox.save();
  res.json({ mailbox: mailbox.toSafeJSON() });
}

export async function setDefaultMailbox(req, res) {
  const mailbox = await Mailbox.findOne({
    _id: req.params.id,
    workspaceId: req.workspace._id,
  });
  if (!mailbox) {
    throw new AppError('Mailbox not found', 404, 'NOT_FOUND');
  }

  await Mailbox.updateMany(
    { workspaceId: req.workspace._id, isDefault: true },
    { $set: { isDefault: false } }
  );

  mailbox.isDefault = true;
  await mailbox.save();

  res.json({ mailbox });
}

export async function deleteMailbox(req, res) {
  const mailbox = await Mailbox.findOneAndDelete({
    _id: req.params.id,
    workspaceId: req.workspace._id,
  });
  if (!mailbox) {
    throw new AppError('Mailbox not found', 404, 'NOT_FOUND');
  }

  if (mailbox.isDefault) {
    const nextDefault = await Mailbox.findOne({ workspaceId: req.workspace._id }).sort({ createdAt: 1 });
    if (nextDefault) {
      nextDefault.isDefault = true;
      await nextDefault.save();
    }
  }

  res.json({ ok: true });
}

export async function testSendMailbox(req, res) {
  const mailbox = await Mailbox.findOne({
    _id: req.params.id,
    workspaceId: req.workspace._id,
  }).select('+encryptedCredentials');

  if (!mailbox) {
    throw new AppError('Mailbox not found', 404, 'NOT_FOUND');
  }

  const credentials = decryptSecret(mailbox.encryptedCredentials, { parseJson: true });
  const adapter = createProviderAdapter(mailbox, credentials);

  const startedAt = Date.now();
  try {
    const result = await adapter.send({
      to: [req.body.to],
      subject: `SendPair Test Email — ${mailbox.label}`,
      text: `Success! Your paired email "${mailbox.fromEmail}" (${mailbox.provider}) is connected and ready to send via SendPair.`,
      html: `<div style="font-family:Inter,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e4e4e7;border-radius:12px;">
        <div style="font-size:18px;font-weight:700;color:#5B4DF5;margin-bottom:8px;">SendPair</div>
        <h2 style="margin:0 0 12px;font-size:20px;color:#18181b;">Mailbox Verified ✓</h2>
        <p style="margin:0 0 16px;color:#52525b;line-height:1.5;">
          Your paired email <strong>${mailbox.fromEmail}</strong> (<code>${mailbox.provider}</code>) successfully delivered this test message.
        </p>
        <p style="margin:0;font-size:12px;color:#71717a;">Label: ${mailbox.label} • Sent at ${new Date().toUTCString()}</p>
      </div>`,
    });

    const latencyMs = Date.now() - startedAt;
    const update = { $set: { status: 'active', lastError: null, lastVerifiedAt: new Date() } };
    if (result.updatedCredentials) {
      update.$set.encryptedCredentials = encryptSecret(result.updatedCredentials);
    }
    await Mailbox.updateOne({ _id: mailbox._id }, update);

    res.json({
      ok: true,
      messageId: result.providerMessageId,
      response: result.providerResponse,
      latencyMs,
    });
  } catch (err) {
    if (err.permanent) {
      await Mailbox.updateOne(
        { _id: mailbox._id },
        { $set: { status: 'error', lastError: err.message } }
      );
    }
    throw new AppError(err.message, 400, err.code || 'TEST_SEND_FAILED');
  }
}

export async function startGoogleOAuth(req, res) {
  if (!env.isGoogleOAuthEnabled) {
    throw new AppError(
      'Google OAuth is not configured on this server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env, or pair Gmail using an App Password via SMTP.',
      501,
      'OAUTH_NOT_CONFIGURED'
    );
  }
  const state = signOAuthState({
    workspaceId: String(req.workspace._id),
    provider: 'gmail_oauth',
    exp: Date.now() + 10 * 60 * 1000,
  });
  res.json({ url: getGoogleAuthUrl(state) });
}

export async function googleOAuthCallback(req, res) {
  const { code, state, error } = req.query;
  const redirectBase = `${env.APP_URL}/mailboxes`;

  if (error) {
    return res.redirect(`${redirectBase}?oauth=error&message=${encodeURIComponent(String(error))}`);
  }

  const stateData = verifyOAuthState(String(state || ''));
  if (!stateData || stateData.provider !== 'gmail_oauth' || !code) {
    return res.redirect(`${redirectBase}?oauth=error&message=Invalid+or+expired+OAuth+state`);
  }

  try {
    const client = createGoogleOAuthClient();
    const { tokens } = await client.getToken(String(code));
    client.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: 'v2', auth: client });
    const { data: profile } = await oauth2.userinfo.get();
    const email = profile.email.toLowerCase();

    const encryptedCredentials = encryptSecret({
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiryDate: tokens.expiry_date || Date.now() + 3500_000,
    });

    const existing = await Mailbox.findOne({
      workspaceId: stateData.workspaceId,
      fromEmail: email,
      provider: 'gmail_oauth',
    });

    if (existing) {
      existing.encryptedCredentials = encryptedCredentials;
      existing.status = 'active';
      existing.lastError = null;
      existing.lastVerifiedAt = new Date();
      await existing.save();
    } else {
      const count = await Mailbox.countDocuments({ workspaceId: stateData.workspaceId });
      await Mailbox.create({
        workspaceId: stateData.workspaceId,
        label: profile.name ? `${profile.name} (Gmail)` : `Gmail (${email})`,
        provider: 'gmail_oauth',
        fromEmail: email,
        fromName: profile.name || '',
        isDefault: count === 0,
        smtpMeta: { authType: 'oauth2' },
        encryptedCredentials,
        status: 'active',
        dailyLimit: 500,
        lastVerifiedAt: new Date(),
      });
    }

    res.redirect(`${redirectBase}?oauth=success&provider=gmail`);
  } catch (err) {
    res.redirect(`${redirectBase}?oauth=error&message=${encodeURIComponent(err.message)}`);
  }
}

export async function startOutlookOAuth(req, res) {
  if (!env.isMicrosoftOAuthEnabled) {
    throw new AppError(
      'Microsoft OAuth is not configured on this server. Set MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET in backend/.env, or pair Outlook via SMTP.',
      501,
      'OAUTH_NOT_CONFIGURED'
    );
  }
  const state = signOAuthState({
    workspaceId: String(req.workspace._id),
    provider: 'outlook_oauth',
    exp: Date.now() + 10 * 60 * 1000,
  });
  res.json({ url: getMicrosoftAuthUrl(state) });
}

export async function outlookOAuthCallback(req, res) {
  const { code, state, error, error_description } = req.query;
  const redirectBase = `${env.APP_URL}/mailboxes`;

  if (error) {
    return res.redirect(
      `${redirectBase}?oauth=error&message=${encodeURIComponent(String(error_description || error))}`
    );
  }

  const stateData = verifyOAuthState(String(state || ''));
  if (!stateData || stateData.provider !== 'outlook_oauth' || !code) {
    return res.redirect(`${redirectBase}?oauth=error&message=Invalid+or+expired+OAuth+state`);
  }

  try {
    const tokens = await exchangeMicrosoftCode(String(code));
    const client = Client.init({ authProvider: (done) => done(null, tokens.access_token) });
    const profile = await client.api('/me').get();
    const email = (profile.mail || profile.userPrincipalName || '').toLowerCase();

    const encryptedCredentials = encryptSecret({
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiryDate: Date.now() + (Number(tokens.expires_in) || 3500) * 1000,
    });

    const existing = await Mailbox.findOne({
      workspaceId: stateData.workspaceId,
      fromEmail: email,
      provider: 'outlook_oauth',
    });

    if (existing) {
      existing.encryptedCredentials = encryptedCredentials;
      existing.status = 'active';
      existing.lastError = null;
      existing.lastVerifiedAt = new Date();
      await existing.save();
    } else {
      const count = await Mailbox.countDocuments({ workspaceId: stateData.workspaceId });
      await Mailbox.create({
        workspaceId: stateData.workspaceId,
        label: profile.displayName ? `${profile.displayName} (Outlook)` : `Outlook (${email})`,
        provider: 'outlook_oauth',
        fromEmail: email,
        fromName: profile.displayName || '',
        isDefault: count === 0,
        smtpMeta: { authType: 'oauth2' },
        encryptedCredentials,
        status: 'active',
        dailyLimit: 500,
        lastVerifiedAt: new Date(),
      });
    }

    res.redirect(`${redirectBase}?oauth=success&provider=outlook`);
  } catch (err) {
    res.redirect(`${redirectBase}?oauth=error&message=${encodeURIComponent(err.message)}`);
  }
}
