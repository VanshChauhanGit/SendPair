import rateLimit from 'express-rate-limit';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many authentication attempts. Please try again in a few minutes.',
    code: 'RATE_LIMITED',
  },
});

export const testSendRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.workspace ? `ws:${req.workspace._id}` : req.ip),
  message: {
    error: 'Too many test emails sent. Please wait a minute.',
    code: 'RATE_LIMITED',
  },
});

export const publicApiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.apiKey ? `key:${req.apiKey._id}` : req.ip),
  message: {
    error: 'API rate limit exceeded (120 requests/minute per API key).',
    code: 'RATE_LIMITED',
  },
});
