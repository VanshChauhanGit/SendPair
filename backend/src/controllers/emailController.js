import { z } from 'zod';
import { EmailLog, Mailbox, Suppression, Template } from '../models/index.js';
import { AppError } from '../utils/errors.js';
import { processEmailDelivery } from '../services/queue/emailProcessor.js';
import { dispatchWebhookEvent } from '../services/queue/webhookDispatcher.js';
import { renderTemplateString } from '../services/email/templateRenderer.js';
import { markdownToHtml } from '../services/email/markdownToHtml.js';
import { validateAttachments } from '../services/email/attachmentValidator.js';

const emailOrArray = z
  .union([z.string().email(), z.array(z.string().email()).min(1)])
  .transform((val) => (Array.isArray(val) ? val : [val]).map((e) => e.toLowerCase().trim()));

export const sendEmailSchema = z
  .object({
    mailbox_id: z.string().optional(),
    to: emailOrArray,
    cc: z.union([z.string().email(), z.array(z.string().email())]).optional().default([]).transform((v) =>
      (Array.isArray(v) ? v : v ? [v] : []).map((e) => e.toLowerCase().trim())
    ),
    bcc: z.union([z.string().email(), z.array(z.string().email())]).optional().default([]).transform((v) =>
      (Array.isArray(v) ? v : v ? [v] : []).map((e) => e.toLowerCase().trim())
    ),
    reply_to: z.string().email().optional().or(z.literal('')),
    from_name: z.string().trim().max(120).optional(),
    subject: z.string().trim().max(300).optional(),
    html: z.string().optional(),
    text: z.string().optional(),
    template_id: z.string().optional(),
    template_slug: z.string().optional(),
    variables: z.record(z.any()).optional().default({}),
    attachments: z
      .array(
        z.object({
          filename: z.string().min(1),
          content: z.string().min(1),
          content_type: z.string().optional(),
          contentType: z.string().optional(),
        })
      )
      .optional()
      .default([]),
    metadata: z.record(z.any()).optional().default({}),
  })
  .refine(
    (data) => Boolean(data.template_id || data.template_slug || data.subject),
    { message: 'Provide either subject or template_id/template_slug', path: ['subject'] }
  )
  .refine(
    (data) => Boolean(data.template_id || data.template_slug || data.html || data.text),
    { message: 'Provide html, text, or a template', path: ['html'] }
  );

async function resolveMailbox(workspaceId, apiKey, requestedMailboxId) {
  const allowedIds = apiKey?.allowedMailboxIds?.map((id) => String(id)) || [];

  if (requestedMailboxId) {
    if (allowedIds.length > 0 && !allowedIds.includes(String(requestedMailboxId))) {
      throw new AppError(
        'This API key is not authorized to send from the requested mailbox_id',
        403,
        'MAILBOX_FORBIDDEN'
      );
    }
    const mb = await Mailbox.findOne({ _id: requestedMailboxId, workspaceId });
    if (!mb) throw new AppError('Mailbox not found in this workspace', 404, 'MAILBOX_NOT_FOUND');
    if (mb.status === 'paused') {
      throw new AppError('This mailbox is currently paused', 400, 'MAILBOX_PAUSED');
    }
    return mb;
  }

  // Fallback: first allowed mailbox (if restricted) or workspace default active mailbox
  if (allowedIds.length > 0) {
    const mb = await Mailbox.findOne({
      _id: { $in: allowedIds },
      workspaceId,
      status: { $ne: 'paused' },
    }).sort({ isDefault: -1, createdAt: 1 });
    if (!mb) throw new AppError('No active allowed mailbox found for this API key', 400, 'NO_ACTIVE_MAILBOX');
    return mb;
  }

  const mb = await Mailbox.findOne({
    workspaceId,
    status: { $ne: 'paused' },
  }).sort({ isDefault: -1, createdAt: 1 });

  if (!mb) {
    throw new AppError(
      'No paired email account found. Pair a mailbox in SendPair before sending.',
      400,
      'NO_ACTIVE_MAILBOX'
    );
  }
  return mb;
}

async function queueEmailForWorkspace({ workspace, apiKey, body, idempotencyKey }) {
  // Check idempotency key first
  if (idempotencyKey) {
    const existing = await EmailLog.findOne({
      workspaceId: workspace._id,
      idempotencyKey,
    });
    if (existing) {
      return { emailLog: existing, duplicate: true };
    }
  }

  const totalRecipients = body.to.length + body.cc.length + body.bcc.length;
  if (totalRecipients > 50) {
    throw new AppError('Maximum 50 total recipients (to + cc + bcc) per request', 400, 'TOO_MANY_RECIPIENTS');
  }

  // Suppression list check
  const allRecipients = [...new Set([...body.to, ...body.cc, ...body.bcc])];
  const suppressed = await Suppression.find({
    workspaceId: workspace._id,
    email: { $in: allRecipients },
  });
  const suppressedSet = new Set(suppressed.map((s) => s.email));

  const to = body.to.filter((e) => !suppressedSet.has(e));
  const cc = body.cc.filter((e) => !suppressedSet.has(e));
  const bcc = body.bcc.filter((e) => !suppressedSet.has(e));

  if (to.length === 0) {
    throw new AppError(
      'All primary "to" recipients are on your suppression list',
      422,
      'RECIPIENT_SUPPRESSED',
      { suppressed: Array.from(suppressedSet) }
    );
  }

  const mailbox = await resolveMailbox(workspace._id, apiKey, body.mailbox_id);

  // Daily quota check (with UTC reset awareness)
  const now = new Date();
  let currentSent = mailbox.dailySentCount;
  if (!mailbox.dailyCountResetAt || now >= mailbox.dailyCountResetAt) {
    currentSent = 0;
  }
  if (currentSent >= mailbox.dailyLimit) {
    throw new AppError(
      `Daily quota exceeded for mailbox "${mailbox.label}" (${mailbox.dailyLimit}/day)`,
      429,
      'QUOTA_EXCEEDED'
    );
  }

  // Template resolution
  let subject = body.subject || '';
  let htmlBody = body.html || '';
  let textBody = body.text || '';

  if (body.template_id || body.template_slug) {
    const query = body.template_id
      ? { _id: body.template_id, workspaceId: workspace._id }
      : { slug: body.template_slug.toLowerCase(), workspaceId: workspace._id };
    const template = await Template.findOne(query);
    if (!template) {
      throw new AppError('Referenced email template not found', 404, 'TEMPLATE_NOT_FOUND');
    }
    subject = body.subject || renderTemplateString(template.subject, body.variables);
    htmlBody = body.html || renderTemplateString(template.htmlBody, body.variables, { escapeHtml: true });
    textBody = body.text || renderTemplateString(template.textBody || '', body.variables);
  } else if (body.variables && Object.keys(body.variables).length > 0) {
    subject = renderTemplateString(subject, body.variables);
    if (htmlBody) htmlBody = renderTemplateString(htmlBody, body.variables, { escapeHtml: true });
    if (textBody) textBody = renderTemplateString(textBody, body.variables);
  }

  if (!htmlBody && textBody) {
    htmlBody = markdownToHtml(textBody);
  }

  const { attachments, attachmentsMeta } = validateAttachments(body.attachments);

  const emailLog = await EmailLog.create({
    workspaceId: workspace._id,
    mailboxId: mailbox._id,
    apiKeyId: apiKey?._id || null,
    idempotencyKey: idempotencyKey || undefined,
    fromEmail: mailbox.fromEmail,
    fromName: body.from_name || mailbox.fromName || '',
    to,
    cc,
    bcc,
    replyTo: body.reply_to || mailbox.replyTo || '',
    subject,
    textBody,
    htmlBody,
    attachmentsMeta,
    status: 'queued',
    provider: mailbox.provider,
    metadata: body.metadata || {},
  });

  await dispatchWebhookEvent(workspace._id, 'email.queued', {
    email_id: String(emailLog._id),
    mailbox_id: String(mailbox._id),
    from: emailLog.fromEmail,
    to: emailLog.to,
    subject: emailLog.subject,
    status: 'queued',
    provider: emailLog.provider,
    metadata: emailLog.metadata,
  });

  try {
    const result = await processEmailDelivery({
      emailLogId: String(emailLog._id),
      attachments,
      attemptNumber: 1,
      maxAttempts: 1,
    });
    return {
      emailLog: result.emailLog,
      duplicate: false,
      suppressedSkipped: Array.from(suppressedSet),
    };
  } catch {
    const updated = await EmailLog.findById(emailLog._id);
    return {
      emailLog: updated || emailLog,
      duplicate: false,
      suppressedSkipped: Array.from(suppressedSet),
    };
  }
}

export async function sendPublicEmail(req, res) {
  const idempotencyKey = req.headers['idempotency-key']
    ? String(req.headers['idempotency-key']).trim().slice(0, 200)
    : undefined;

  const { emailLog, duplicate, suppressedSkipped } = await queueEmailForWorkspace({
    workspace: req.workspace,
    apiKey: req.apiKey,
    body: req.body,
    idempotencyKey,
  });

  res.status(202).json({
    id: emailLog._id,
    status: emailLog.status,
    mailbox_id: emailLog.mailboxId,
    from: emailLog.fromEmail,
    to: emailLog.to,
    subject: emailLog.subject,
    provider: emailLog.provider,
    idempotent_replay: duplicate,
    ...(suppressedSkipped?.length ? { suppressed_skipped: suppressedSkipped } : {}),
    created_at: emailLog.createdAt,
  });
}

export async function sendPlaygroundEmail(req, res) {
  const { emailLog, suppressedSkipped } = await queueEmailForWorkspace({
    workspace: req.workspace,
    apiKey: null,
    body: req.body,
    idempotencyKey: undefined,
  });

  res.status(202).json({
    id: emailLog._id,
    status: emailLog.status,
    mailbox_id: emailLog.mailboxId,
    from: emailLog.fromEmail,
    to: emailLog.to,
    subject: emailLog.subject,
    provider: emailLog.provider,
    ...(suppressedSkipped?.length ? { suppressed_skipped: suppressedSkipped } : {}),
    created_at: emailLog.createdAt,
  });
}

export async function listEmails(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const filter = { workspaceId: req.workspace._id };

  // If authenticated via API key with restricted mailboxes, scope logs accordingly
  if (req.apiKey && req.apiKey.allowedMailboxIds?.length > 0) {
    filter.mailboxId = { $in: req.apiKey.allowedMailboxIds };
  }

  if (req.query.status && ['queued', 'processing', 'sent', 'failed'].includes(req.query.status)) {
    filter.status = req.query.status;
  }
  if (req.query.mailbox_id) {
    filter.mailboxId = req.query.mailbox_id;
  }
  if (req.query.to) {
    filter.to = { $regex: String(req.query.to).trim(), $options: 'i' };
  }
  if (req.query.search) {
    const q = String(req.query.search).trim();
    filter.$or = [
      { subject: { $regex: q, $options: 'i' } },
      { to: { $regex: q, $options: 'i' } },
      { fromEmail: { $regex: q, $options: 'i' } },
    ];
  }
  if (req.query.from_date || req.query.to_date) {
    filter.createdAt = {};
    if (req.query.from_date) filter.createdAt.$gte = new Date(String(req.query.from_date));
    if (req.query.to_date) filter.createdAt.$lte = new Date(String(req.query.to_date));
  }

  const [items, total] = await Promise.all([
    EmailLog.find(filter)
      .select('-htmlBody -textBody')
      .populate('mailboxId', 'label fromEmail provider')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    EmailLog.countDocuments(filter),
  ]);

  res.json({
    data: items,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit) || 1,
    },
  });
}

export async function getEmail(req, res) {
  const email = await EmailLog.findOne({
    _id: req.params.id,
    workspaceId: req.workspace._id,
  }).populate('mailboxId', 'label fromEmail provider status');

  if (!email) {
    throw new AppError('Email log not found', 404, 'NOT_FOUND');
  }

  if (
    req.apiKey &&
    req.apiKey.allowedMailboxIds?.length > 0 &&
    !req.apiKey.allowedMailboxIds.map(String).includes(String(email.mailboxId?._id || email.mailboxId))
  ) {
    throw new AppError('API key cannot access logs for this mailbox', 403, 'FORBIDDEN');
  }

  res.json({ email });
}

export async function retryEmail(req, res) {
  const email = await EmailLog.findOne({
    _id: req.params.id,
    workspaceId: req.workspace._id,
  });
  if (!email) {
    throw new AppError('Email log not found', 404, 'NOT_FOUND');
  }

  email.status = 'queued';
  email.error = null;
  email.errorCode = null;
  await email.save();

  try {
    const result = await processEmailDelivery({
      emailLogId: String(email._id),
      attachments: [],
      attemptNumber: (email.attempts || 0) + 1,
      maxAttempts: (email.attempts || 0) + 1,
    });
    return res.json({
      id: result.emailLog._id,
      status: result.emailLog.status,
      latencyMs: result.latencyMs,
      message: 'Email delivered',
    });
  } catch (err) {
    return res.status(502).json({
      id: email._id,
      status: 'failed',
      error: err.message,
    });
  }
}

export async function listPublicMailboxes(req, res) {
  const filter = { workspaceId: req.workspace._id, status: { $ne: 'paused' } };
  if (req.apiKey?.allowedMailboxIds?.length > 0) {
    filter._id = { $in: req.apiKey.allowedMailboxIds };
  }
  const mailboxes = await Mailbox.find(filter)
    .select('label provider fromEmail fromName replyTo isDefault status dailyLimit dailySentCount createdAt')
    .sort({ isDefault: -1, createdAt: 1 });

  res.json({ data: mailboxes });
}
