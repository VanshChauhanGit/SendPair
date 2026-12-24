import mongoose from 'mongoose';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import apiRoutes from './routes/apiRoutes.js';
import v1Routes from './routes/v1Routes.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(helmet());

  // Allow dashboard CORS with credentials; public /v1/* accepts any origin (API-key auth)
  app.use((req, res, next) => {
    if (req.path.startsWith('/v1/')) {
      return cors({ origin: true, credentials: false })(req, res, next);
    }
    return cors({
      origin: (origin, callback) => {
        const isAllowedConfigured = !origin || env.corsOrigins.includes(origin);
        const isDevLocalhost =
          env.NODE_ENV === 'development' &&
          origin &&
          /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

        if (isAllowedConfigured || isDevLocalhost) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    })(req, res, next);
  });

  app.use(cookieParser());
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  app.get('/', (req, res) => {
    res.json({
      status: 'ok',
      service: 'sendpair-api',
      health: '/health',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'sendpair-api',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', apiRoutes);
  app.use('/v1', v1Routes);

  app.use((req, res) => {
    res.status(404).json({
      error: `Route not found: ${req.method} ${req.originalUrl}`,
      code: 'NOT_FOUND',
    });
  });

  app.use(errorHandler);
  return app;
}

// Default export for Vercel's Express runtime auto-detection
const defaultApp = createApp();
let dbConnectPromise = null;

export default async function vercelHandler(req, res) {
  if (mongoose.connection.readyState !== 1) {
    if (!dbConnectPromise) {
      dbConnectPromise = connectDB().catch((err) => {
        dbConnectPromise = null;
        throw err;
      });
    }
    await dbConnectPromise;
  }
  return defaultApp(req, res);
}
