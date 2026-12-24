import { Worker, UnrecoverableError } from 'bullmq';
import { createRedisConnection } from '../../config/redis.js';
import { env } from '../../config/env.js';
import { EmailLog, Mailbox } from '../../models/index.js';
import { decryptSecret, encryptSecret } from '../../utils/crypto.js';
import { createProviderAdapter } from '../providers/index.js';
import { EMAIL_QUEUE_NAME } from './emailQueue.js';
import { dispatchWebhookEvent } from './webhookDispatcher.js';
import { logger } from '../../utils/logger.js';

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

export function startEmailWorker() {
  const worker = new Worker(
    EMAIL_QUEUE_NAME,
    async (job) => {
      const { emailLogId, attachments = [] } = job.data;
      const attemptNumber = (job.attemptsMade || 0) + 1;
      const startTime = Date.now();

      const emailLog = await EmailLog.findById(emailLogId);
      if (!emailLog) {
        throw new UnrecoverableError(`EmailLog ${emailLogId} not found`);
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
        throw new UnrecoverableError(emailLog.error);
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
        throw new UnrecoverableError(emailLog.error);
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

        // Persist refreshed OAuth tokens if updated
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

        return { ok: true, emailLogId: String(emailLog._id), latencyMs };
      } catch (err) {
        const latencyMs = Date.now() - startTime;
        const isPermanent = Boolean(err?.permanent);
        const maxAttempts = job.opts?.attempts || 3;
        const isFinalAttempt = isPermanent || attemptNumber >= maxAttempts;

        emailLog.latencyMs = latencyMs;
        emailLog.error = err.message || 'Unknown provider error';
        emailLog.errorCode = err.code || 'PROVIDER_ERROR';

        if (isPermanent) {
          // Mark mailbox in error state so user sees clear reconnect guidance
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

        if (isPermanent) {
          throw new UnrecoverableError(err.message);
        }
        throw err;
      }
    },
    {
      connection: createRedisConnection('email-worker'),
      concurrency: env.EMAIL_QUEUE_CONCURRENCY,
      settings: {
        backoffStrategy: (attemptsMade) => {
          // Exponential backoff: 5s, 25s, 125s
          return 5000 * Math.pow(5, Math.max(0, attemptsMade - 1));
        },
      },
    }
  );

  worker.on('completed', (job) => {
    logger.info('Email job completed', { jobId: job.id, emailLogId: job.data?.emailLogId });
  });

  worker.on('failed', (job, err) => {
    logger.warn('Email job failed', {
      jobId: job?.id,
      emailLogId: job?.data?.emailLogId,
      attemptsMade: job?.attemptsMade,
      error: err?.message,
    });
  });

  logger.info('BullMQ email worker started', { concurrency: env.EMAIL_QUEUE_CONCURRENCY });
  return worker;
}
