import mongoose from 'mongoose';

export const WEBHOOK_EVENTS = ['email.queued', 'email.sent', 'email.failed'];

const webhookEndpointSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    url: { type: String, required: true, trim: true },
    encryptedSecret: { type: String, required: true, select: false },
    secretPreview: { type: String, required: true },
    events: {
      type: [String],
      enum: WEBHOOK_EVENTS,
      default: WEBHOOK_EVENTS,
    },
    status: { type: String, enum: ['active', 'paused'], default: 'active' },
    description: { type: String, default: '', trim: true, maxlength: 200 },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

export const WebhookEndpoint = mongoose.model('WebhookEndpoint', webhookEndpointSchema);
