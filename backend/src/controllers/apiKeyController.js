import { z } from 'zod';
import { ApiKey, Mailbox } from '../models/index.js';
import { API_SCOPES, generateApiKey } from '../utils/apiKey.js';
import { AppError } from '../utils/errors.js';

export const createApiKeySchema = z.object({
  name: z.string().trim().min(1, 'Key name is required').max(100),
  scopes: z
    .array(z.enum(API_SCOPES))
    .min(1, 'Select at least one scope')
    .default(['send:email', 'read:logs', 'read:mailboxes']),
  allowedMailboxIds: z.array(z.string()).optional().default([]),
});

export async function listApiKeys(req, res) {
  const keys = await ApiKey.find({ workspaceId: req.workspace._id })
    .populate('allowedMailboxIds', 'label fromEmail provider status')
    .sort({ createdAt: -1 });
  res.json({ apiKeys: keys });
}

export async function createApiKey(req, res) {
  const { name, scopes, allowedMailboxIds } = req.body;

  // Validate all mailbox IDs belong to this workspace
  if (allowedMailboxIds.length > 0) {
    const validCount = await Mailbox.countDocuments({
      _id: { $in: allowedMailboxIds },
      workspaceId: req.workspace._id,
    });
    if (validCount !== allowedMailboxIds.length) {
      throw new AppError(
        'One or more selected mailboxes do not belong to your workspace',
        400,
        'INVALID_MAILBOX'
      );
    }
  }

  const { rawKey, keyHash, keyPrefix } = generateApiKey();

  const apiKey = await ApiKey.create({
    workspaceId: req.workspace._id,
    name,
    keyPrefix,
    keyHash,
    scopes,
    allowedMailboxIds,
  });

  const populated = await ApiKey.findById(apiKey._id).populate(
    'allowedMailboxIds',
    'label fromEmail provider status'
  );

  // Return rawKey ONCE at creation time
  res.status(201).json({
    apiKey: populated,
    rawKey,
  });
}

export async function revokeApiKey(req, res) {
  const key = await ApiKey.findOne({
    _id: req.params.id,
    workspaceId: req.workspace._id,
  });
  if (!key) {
    throw new AppError('API key not found', 404, 'NOT_FOUND');
  }
  key.revokedAt = new Date();
  await key.save();
  res.json({ ok: true, apiKey: key });
}
