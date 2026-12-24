import { EmailLog, Mailbox } from '../../models/index.js';
import { decryptSecret, encryptSecret } from '../../utils/crypto.js';
import { createProviderAdapter } from '../providers/index.js';
import { dispatchWebhookEvent } from './webhookDispatcher.js';

function getNextUtcMidnight() {
  const d = new Date();
  d.setUTCHours(24, 0, 0, 0);
  return d;
}

async function ensureDailyQuotaReset(mailbox) {
  const now = new Date();
  if (!mailbox.dailyCountResetAt || now >= mailbox.dailyCountResetAt) {
    mailbox.dailySentCount = 0;
    mailbox.dailyCountResetAt = getNextUtcMidnight();
    await Mailbox.updateOne(
      { _id: mailbox._id },
      { $set: { dailySentCount: 0, dailyCountResetAt: mailbox.dailyCountResetAt } }
    );
  }
}

/**
 * Shared delivery engine used by both the BullMQ worker and
 * serverless direct-send mode (Vercel).
 */
export async function processEmailDelivery({
  emailLogId,
  attachments = [],
  attemptNumber = 1,
  maxAttempts = 1,
}) {
  const startTime = Date.now();

  const emailLog = await EmailLog.findById(emailLogId);
  if (!emailLog) {
    const err = new Error(`EmailLog ${emailLogId} not found`);
    err.permanent = true;
    throw err;
  }

  emailLog.status = 'processing';
  emailLog.attempts = attemptNumber;
  await emailLog.save();

  const mailbox = await Mailbox.findOne({
    _id: emailLog.mailboxId,
    workspaceId: emailLog.workspaceId,
  }).select('+encryptedCredentials');

  if (!mailbox) {
    emailLog.status = 'failed';
    emailLog.error = 'Paired mailbox no longer exists';
    emailLog.errorCode = 'MAILBOX_NOT_FOUND';
    await emailLog.save();
    await dispatchWebhookEvent(emailLog.workspaceId, 'email.failed', {
      email_id: String(emailLog._id),
      mailbox_id: String(emailLog.mailboxId),
      to: emailLog.to,
      subject: emailLog.subject,
      status: 'failed',
      error: emailLog.error,
      error_code: emailLog.errorCode,
      metadata: emailLog.metadata,
    });
    const err = new Error(emailLog.error);
    err.permanent = true;
    throw err;
  }

  await ensureDailyQuotaReset(mailbox);

  if (mailbox.dailySentCount >= mailbox.dailyLimit) {
    emailLog.status = 'failed';
    emailLog.error = `Daily sending limit reached for mailbox "${mailbox.label}" (${mailbox.dailyLimit}/day)`;
    emailLog.errorCode = 'QUOTA_EXCEEDED';
    await emailLog.save();
    await dispatchWebhookEvent(emailLog.workspaceId, 'email.failed', {
      email_id: String(emailLog._id),
      mailbox_id: String(mailbox._id),
      to: emailLog.to,
      subject: emailLog.subject,
      status: 'failed',
      error: emailLog.error,
      error_code: emailLog.errorCode,
      metadata: emailLog.metadata,
    });
    const err = new Error(emailLog.error);
    err.permanent = true;
    throw err;
  }

  // Decrypt credentials ONLY in memory at send time
  const credentials = decryptSecret(mailbox.encryptedCredentials, { parseJson: true });
  const adapter = createProviderAdapter(mailbox, credentials);

  try {
    const result = await adapter.send({
      fromName: emailLog.fromName || mailbox.fromName,
      to: emailLog.to,
      cc: emailLog.cc,
      bcc: emailLog.bcc,
      replyTo: emailLog.replyTo || mailbox.replyTo,
      subject: emailLog.subject,
      text: emailLog.textBody,
      html: emailLog.htmlBody,
      attachments,
    });

    const latencyMs = Date.now() - startTime;

    const mailboxUpdate = {
      $inc: { dailySentCount: 1 },
      $set: { status: 'active', lastError: null, lastVerifiedAt: new Date() },
    };
    if (result.updatedCredentials) {
      mailboxUpdate.$set.encryptedCredentials = encryptSecret(result.updatedCredentials);
    }
    await Mailbox.updateOne({ _id: mailbox._id }, mailboxUpdate);

    emailLog.status = 'sent';
    emailLog.providerMessageId = result.providerMessageId;
    emailLog.providerResponse = result.providerResponse;
    emailLog.latencyMs = latencyMs;
    emailLog.error = null;
    emailLog.errorCode = null;
    emailLog.sentAt = new Date();
    await emailLog.save();

    await dispatchWebhookEvent(emailLog.workspaceId, 'email.sent', {
      email_id: String(emailLog._id),
      mailbox_id: String(mailbox._id),
      from: emailLog.fromEmail,
      to: emailLog.to,
      subject: emailLog.subject,
      status: 'sent',
      provider: emailLog.provider,
      provider_message_id: result.providerMessageId,
      latency_ms: latencyMs,
      sent_at: emailLog.sentAt.toISOString(),
      metadata: emailLog.metadata,
    });

    return { ok: true, emailLog, latencyMs };
  } catch (err) {
    const latencyMs = Date.now() - startTime;
    const isPermanent = Boolean(err?.permanent);
    const isFinalAttempt = isPermanent || attemptNumber >= maxAttempts;

    emailLog.latencyMs = latencyMs;
    emailLog.error = err.message || 'Unknown provider error';
    emailLog.errorCode = err.code || 'PROVIDER_ERROR';

    if (isPermanent) {
      await Mailbox.updateOne(
        { _id: mailbox._id },
        { $set: { status: 'error', lastError: err.message } }
      );
    }

    if (isFinalAttempt) {
      emailLog.status = 'failed';
      await emailLog.save();
      await dispatchWebhookEvent(emailLog.workspaceId, 'email.failed', {
        email_id: String(emailLog._id),
        mailbox_id: String(mailbox._id),
        from: emailLog.fromEmail,
        to: emailLog.to,
        subject: emailLog.subject,
        status: 'failed',
        provider: emailLog.provider,
        error: emailLog.error,
        error_code: emailLog.errorCode,
        attempts: attemptNumber,
        metadata: emailLog.metadata,
      });
    } else {
      emailLog.status = 'queued';
      await emailLog.save();
    }

    throw err;
  }
}
