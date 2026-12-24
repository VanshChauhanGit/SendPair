import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { apiKeyAuth, requireScope } from '../middleware/apiKeyAuth.js';
import { publicApiRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import * as email from '../controllers/emailController.js';
import * as template from '../controllers/templateController.js';

const router = Router();

router.use(apiKeyAuth);
router.use(publicApiRateLimiter);

// Sending
router.post(
  '/emails',
  requireScope('send:email'),
  validate(email.sendEmailSchema),
  asyncHandler(email.sendPublicEmail)
);

// Mailboxes
router.get(
  '/mailboxes',
  requireScope('read:mailboxes'),
  asyncHandler(email.listPublicMailboxes)
);

// Delivery Logs
router.get('/emails', requireScope('read:logs'), asyncHandler(email.listEmails));
router.get('/emails/:id', requireScope('read:logs'), asyncHandler(email.getEmail));
router.post('/emails/:id/retry', requireScope('send:email'), asyncHandler(email.retryEmail));

// Templates
router.get('/templates', requireScope('manage:templates'), asyncHandler(template.listTemplates));
router.post(
  '/templates',
  requireScope('manage:templates'),
  validate(template.createTemplateSchema),
  asyncHandler(template.createTemplate)
);

export default router;
