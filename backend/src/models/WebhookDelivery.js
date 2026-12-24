import mongoose from 'mongoose';

const webhookDeliverySchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    webhookId: { type: mongoose.Schema.Types.ObjectId, ref: 'WebhookEndpoint', required: true, index: true },
    event: { type: String, required: true },
    payload: { type: mongoose.Schema.Types.Mixed, required: true },
    responseStatus: { type: Number, default: null },
    success: { type: Boolean, default: false },
    attempts: { type: Number, default: 1 },
    lastError: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

webhookDeliverySchema.index({ workspaceId: 1, createdAt: -1 });

export const WebhookDelivery = mongoose.model('WebhookDelivery', webhookDeliverySchema);
