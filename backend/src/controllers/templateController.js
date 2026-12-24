import { z } from 'zod';
import { Mailbox, Template } from '../models/index.js';
import { AppError } from '../utils/errors.js';
import { decryptSecret, encryptSecret } from '../utils/crypto.js';
import { createProviderAdapter } from '../services/providers/index.js';
import { extractTemplateVariables, renderTemplateString } from '../services/email/templateRenderer.js';
import { markdownToHtml } from '../services/email/markdownToHtml.js';

function slugify(str) {
  return String(str)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const createTemplateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  slug: z.string().trim().min(1).max(120).optional(),
  subject: z.string().trim().min(1, 'Subject is required').max(300),
  htmlBody: z.string().min(1, 'HTML body is required'),
  textBody: z.string().optional().default(''),
});

export const updateTemplateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  slug: z.string().trim().min(1).max(120).optional(),
  subject: z.string().trim().min(1).max(300).optional(),
  htmlBody: z.string().min(1).optional(),
  textBody: z.string().optional(),
});

export const testTemplateSchema = z.object({
  to: z.string().trim().email('Valid recipient email is required'),
  mailboxId: z.string().optional(),
  variables: z.record(z.any()).optional().default({}),
});

export async function listTemplates(req, res) {
  const templates = await Template.find({ workspaceId: req.workspace._id }).sort({ updatedAt: -1 });
  res.json({ templates });
}

export async function getTemplate(req, res) {
  const template = await Template.findOne({
    _id: req.params.id,
    workspaceId: req.workspace._id,
  });
  if (!template) throw new AppError('Template not found', 404, 'NOT_FOUND');
  res.json({ template });
}

export async function createTemplate(req, res) {
  const { name, subject, htmlBody, textBody } = req.body;
  const slug = slugify(req.body.slug || name);
  const variables = extractTemplateVariables(subject, htmlBody, textBody);

  const template = await Template.create({
    workspaceId: req.workspace._id,
    name,
    slug,
    subject,
    htmlBody,
    textBody,
    variables,
  });

  res.status(201).json({ template });
}

export async function updateTemplate(req, res) {
  const template = await Template.findOne({
    _id: req.params.id,
    workspaceId: req.workspace._id,
  });
  if (!template) throw new AppError('Template not found', 404, 'NOT_FOUND');

  if (req.body.name !== undefined) template.name = req.body.name;
  if (req.body.slug !== undefined) template.slug = slugify(req.body.slug);
  if (req.body.subject !== undefined) template.subject = req.body.subject;
  if (req.body.htmlBody !== undefined) template.htmlBody = req.body.htmlBody;
  if (req.body.textBody !== undefined) template.textBody = req.body.textBody;

  template.variables = extractTemplateVariables(
    template.subject,
    template.htmlBody,
    template.textBody
  );
  await template.save();

  res.json({ template });
}

export async function deleteTemplate(req, res) {
  const template = await Template.findOneAndDelete({
    _id: req.params.id,
    workspaceId: req.workspace._id,
  });
  if (!template) throw new AppError('Template not found', 404, 'NOT_FOUND');
  res.json({ ok: true });
}

export async function testSendTemplate(req, res) {
  const template = await Template.findOne({
    _id: req.params.id,
    workspaceId: req.workspace._id,
  });
  if (!template) throw new AppError('Template not found', 404, 'NOT_FOUND');

  let mailbox;
  if (req.body.mailboxId) {
    mailbox = await Mailbox.findOne({
      _id: req.body.mailboxId,
      workspaceId: req.workspace._id,
    }).select('+encryptedCredentials');
  } else {
    mailbox = await Mailbox.findOne({
      workspaceId: req.workspace._id,
      status: 'active',
    })
      .sort({ isDefault: -1, createdAt: 1 })
      .select('+encryptedCredentials');
  }

  if (!mailbox) {
    throw new AppError('No active paired mailbox available for test send', 400, 'NO_MAILBOX');
  }

  const vars = req.body.variables || {};
  const subject = renderTemplateString(template.subject, vars);
  const html = renderTemplateString(template.htmlBody, vars, { escapeHtml: true });
  const text = template.textBody
    ? renderTemplateString(template.textBody, vars)
    : undefined;

  const credentials = decryptSecret(mailbox.encryptedCredentials, { parseJson: true });
  const adapter = createProviderAdapter(mailbox, credentials);

  const result = await adapter.send({
    to: [req.body.to],
    subject: `[Test] ${subject}`,
    html: html || markdownToHtml(text || ''),
    text,
  });

  if (result.updatedCredentials) {
    await Mailbox.updateOne(
      { _id: mailbox._id },
      { $set: { encryptedCredentials: encryptSecret(result.updatedCredentials) } }
    );
  }

  res.json({
    ok: true,
    mailbox: mailbox.fromEmail,
    messageId: result.providerMessageId,
  });
}
