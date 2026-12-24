import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    googleId: { type: String, unique: true, sparse: true, index: true },
    avatar: { type: String, default: '' },
    authProvider: { type: String, enum: ['google'], default: 'google' },
    isVerified: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

export const User = mongoose.model('User', userSchema);
