import mongoose from 'mongoose';

const suppressionSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    reason: { type: String, enum: ['manual', 'hard_bounce', 'invalid'], default: 'manual' },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

suppressionSchema.index({ workspaceId: 1, email: 1 }, { unique: true });

export const Suppression = mongoose.model('Suppression', suppressionSchema);
