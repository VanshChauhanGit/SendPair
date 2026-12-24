import mongoose from 'mongoose';

const attachmentMetaSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true },
    contentType: { type: String, default: 'application/octet-stream' },
    size: { type: Number, required: true },
  },
  { _id: false }
);

const emailLogSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    mailboxId: { type: mongoose.Schema.Types.ObjectId, ref: 'Mailbox', required: true, index: true },
    apiKeyId: { type: mongoose.Schema.Types.ObjectId, ref: 'ApiKey', default: null },
    idempotencyKey: { type: String, default: undefined },
    fromEmail: { type: String, required: true, lowercase: true },
    fromName: { type: String, default: '' },
    to: { type: [String], required: true },
    cc: { type: [String], default: [] },
    bcc: { type: [String], default: [] },
    replyTo: { type: String, default: '' },
    subject: { type: String, required: true },
    textBody: { type: String, default: '' },
    htmlBody: { type: String, default: '' },
    attachmentsMeta: { type: [attachmentMetaSchema], default: [] },
    status: {
      type: String,
      enum: ['queued', 'processing', 'sent', 'failed'],
      default: 'queued',
      index: true,
    },
    provider: {
      type: String,
      enum: ['smtp', 'gmail_oauth', 'outlook_oauth'],
      required: true,
    },
    providerMessageId: { type: String, default: null },
    providerResponse: { type: String, default: null },
    attempts: { type: Number, default: 0 },
    error: { type: String, default: null },
    errorCode: { type: String, default: null },
    latencyMs: { type: Number, default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    sentAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

emailLogSchema.index({ workspaceId: 1, createdAt: -1 });
emailLogSchema.index(
  { workspaceId: 1, idempotencyKey: 1 },
  { unique: true, sparse: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const EmailLog = mongoose.model('EmailLog', emailLogSchema);
