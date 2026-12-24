import mongoose from 'mongoose';

const mailboxSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    label: { type: String, required: true, trim: true, maxlength: 100 },
    provider: {
      type: String,
      enum: ['smtp', 'gmail_oauth', 'outlook_oauth'],
      required: true,
    },
    fromEmail: { type: String, required: true, lowercase: true, trim: true },
    fromName: { type: String, default: '', trim: true, maxlength: 120 },
    replyTo: { type: String, default: '', lowercase: true, trim: true },
    isDefault: { type: Boolean, default: false },
    smtpMeta: {
      host: { type: String, default: '' },
      port: { type: Number, default: 587 },
      secure: { type: Boolean, default: false },
      authType: { type: String, enum: ['password', 'app_password', 'oauth2'], default: 'password' },
      username: { type: String, default: '' },
      rejectUnauthorized: { type: Boolean, default: true },
    },
    encryptedCredentials: { type: String, required: true, select: false },
    status: { type: String, enum: ['active', 'error', 'paused'], default: 'active', index: true },
    dailyLimit: { type: Number, default: 500, min: 1 },
    dailySentCount: { type: Number, default: 0, min: 0 },
    dailyCountResetAt: {
      type: Date,
      default: () => {
        const d = new Date();
        d.setUTCHours(24, 0, 0, 0);
        return d;
      },
    },
    lastVerifiedAt: { type: Date, default: null },
    lastError: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

mailboxSchema.index({ workspaceId: 1, fromEmail: 1, provider: 1 });
mailboxSchema.index({ workspaceId: 1, isDefault: 1 });

mailboxSchema.methods.toSafeJSON = function () {
  const obj = this.toObject();
  delete obj.encryptedCredentials;
  return obj;
};

export const Mailbox = mongoose.model('Mailbox', mailboxSchema);
