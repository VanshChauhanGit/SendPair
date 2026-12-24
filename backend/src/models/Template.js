import mongoose from 'mongoose';

const templateSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, lowercase: true, trim: true, maxlength: 120 },
    subject: { type: String, required: true, trim: true, maxlength: 300 },
    htmlBody: { type: String, required: true },
    textBody: { type: String, default: '' },
    variables: { type: [String], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

templateSchema.index({ workspaceId: 1, slug: 1 }, { unique: true });

export const Template = mongoose.model('Template', templateSchema);
