import { z } from 'zod';
import { Suppression, WebhookDelivery, WebhookEndpoint, WEBHOOK_EVENTS } from '../models/index.js';
import { encryptSecret, generateRandomSecret } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

export const createWebhookSchema = z.object({
  url: z.string().url('Enter a valid https:// or http:// URL'),
  events: z.array(z.enum(WEBHOOK_EVENTS)).min(1, 'Select at least one event').default(WEBHOOK_EVENTS),
  description: z.string().trim().max(200).optional().default(''),
});

export const updateWebhookSchema = z.object({
  url: z.string().url().optional(),
  events: z.array(z.enum(WEBHOOK_EVENTS)).min(1).optional(),
  status: z.enum(['active', 'paused']).optional(),
  description: z.string().trim().max(200).optional(),
});

export const createSuppressionSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  reason: z.enum(['manual', 'hard_bounce', 'invalid']).optional().default('manual'),
});

export async function listWebhookEndpoints(req, res) {
  const webhooks = await WebhookEndpoint.find({ workspaceId: req.workspace._id }).sort({
    createdAt: -1,
  });
  res.json({ webhooks });
}

export async function createWebhookEndpoint(req, res) {
  const rawSecret = generateRandomSecret('whsec_', 24);
  const webhook = await WebhookEndpoint.create({
    workspaceId: req.workspace._id,
    url: req.body.url,
    encryptedSecret: encryptSecret(rawSecret),
    secretPreview: `${rawSecret.slice(0, 12)}...`,
    events: req.body.events,
    description: req.body.description,
    status: 'active',
  });

  const safe = webhook.toObject();
  delete safe.encryptedSecret;
  res.status(201).json({ webhook: safe, signingSecret: rawSecret });
}

export async function updateWebhookEndpoint(req, res) {
  const webhook = await WebhookEndpoint.findOne({
    _id: req.params.id,
    workspaceId: req.workspace._id,
  });
  if (!webhook) throw new AppError('Webhook endpoint not found', 404, 'NOT_FOUND');

  if (req.body.url !== undefined) webhook.url = req.body.url;
  if (req.body.events !== undefined) webhook.events = req.body.events;
  if (req.body.status !== undefined) webhook.status = req.body.status;
  if (req.body.description !== undefined) webhook.description = req.body.description;
  await webhook.save();

  res.json({ webhook });
}

export async function deleteWebhookEndpoint(req, res) {
  const deleted = await WebhookEndpoint.findOneAndDelete({
    _id: req.params.id,
    workspaceId: req.workspace._id,
  });
  if (!deleted) throw new AppError('Webhook endpoint not found', 404, 'NOT_FOUND');
  res.json({ ok: true });
}

export async function listWebhookDeliveries(req, res) {
  const deliveries = await WebhookDelivery.find({ workspaceId: req.workspace._id })
    .populate('webhookId', 'url')
    .sort({ createdAt: -1 })
    .limit(50);
  res.json({ deliveries });
}

export async function listSuppressions(req, res) {
  const suppressions = await Suppression.find({ workspaceId: req.workspace._id }).sort({
    createdAt: -1,
  });
  res.json({ suppressions });
}

export async function addSuppression(req, res) {
  const entry = await Suppression.findOneAndUpdate(
    { workspaceId: req.workspace._id, email: req.body.email },
    { $set: { reason: req.body.reason } },
    { upsert: true, new: true }
  );
  res.status(201).json({ suppression: entry });
}

export async function removeSuppression(req, res) {
  const deleted = await Suppression.findOneAndDelete({
    _id: req.params.id,
    workspaceId: req.workspace._id,
  });
  if (!deleted) throw new AppError('Suppression entry not found', 404, 'NOT_FOUND');
  res.json({ ok: true });
}
