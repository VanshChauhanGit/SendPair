import mongoose from 'mongoose';

const workspaceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    plan: { type: String, enum: ['free', 'pro', 'business'], default: 'free' },
    dailyLimit: { type: Number, default: 1000, min: 1 },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

export const Workspace = mongoose.model('Workspace', workspaceSchema);
