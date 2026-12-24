import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';

let appInstance = null;
let dbPromise = null;

async function ensureInitialized() {
  if (mongoose.connection.readyState !== 1) {
    if (!dbPromise) {
      dbPromise = connectDB().catch((err) => {
        dbPromise = null;
        throw err;
      });
    }
    await dbPromise;
  }

  if (!appInstance) {
    appInstance = createApp();
  }
  return appInstance;
}

export default async function handler(req, res) {
  const app = await ensureInitialized();
  return app(req, res);
}
