import mongoose from 'mongoose';
import { API_SCOPES } from '../utils/apiKey.js';

const apiKeySchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    keyPrefix: { type: String, required: true },
    keyHash: { type: String, required: true, unique: true, index: true, select: false },
    scopes: {
      type: [String],
      enum: API_SCOPES,
      default: ['send:email', 'read:logs', 'read:mailboxes'],
    },
    allowedMailboxIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Mailbox' }],
      default: [],
    },
    lastUsedAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

apiKeySchema.index({ workspaceId: 1, revokedAt: 1 });

export const ApiKey = mongoose.model('ApiKey', apiKeySchema);
