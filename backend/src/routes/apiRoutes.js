import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { jwtAuth } from '../middleware/jwtAuth.js';
import { validate } from '../middleware/validate.js';
import { authRateLimiter, testSendRateLimiter } from '../middleware/rateLimiter.js';

import * as auth from '../controllers/authController.js';
import * as workspace from '../controllers/workspaceController.js';
import * as mailbox from '../controllers/mailboxController.js';
import * as apiKey from '../controllers/apiKeyController.js';
import * as template from '../controllers/templateController.js';
import * as email from '../controllers/emailController.js';
import * as webhook from '../controllers/webhookController.js';
import * as analytics from '../controllers/analyticsController.js';

const router = Router();

// Public OAuth callbacks (verified via HMAC-signed state token)
router.get('/auth/google/callback', asyncHandler(auth.googleLoginCallback));
router.get('/oauth/gmail/callback', asyncHandler(mailbox.googleOAuthCallback));
router.get('/oauth/outlook/callback', asyncHandler(mailbox.outlookOAuthCallback));

// Auth (Google-only)
router.get('/auth/google/status', asyncHandler(auth.getGoogleAuthStatus));
router.get('/auth/google/start', authRateLimiter, asyncHandler(auth.startGoogleLogin));
router.post('/auth/logout', asyncHandler(auth.logout));

// Protected dashboard routes
router.use(jwtAuth);

router.get('/auth/me', asyncHandler(auth.me));
router.patch('/auth/profile', validate(auth.updateProfileSchema), asyncHandler(auth.updateProfile));

// Workspace
router.get('/workspace', asyncHandler(workspace.getWorkspace));
router.patch('/workspace', validate(workspace.updateWorkspaceSchema), asyncHandler(workspace.updateWorkspace));

// Analytics / Overview
router.get('/analytics/overview', asyncHandler(analytics.getOverviewAnalytics));

// OAuth start & status
router.get('/oauth/status', asyncHandler(mailbox.getOAuthAvailability));
router.get('/oauth/gmail/start', asyncHandler(mailbox.startGoogleOAuth));
router.get('/oauth/outlook/start', asyncHandler(mailbox.startOutlookOAuth));

// Mailboxes
router.get('/mailboxes/detect', asyncHandler(mailbox.detectSmtp));
router.get('/mailboxes', asyncHandler(mailbox.listMailboxes));
router.post('/mailboxes', validate(mailbox.createSmtpMailboxSchema), asyncHandler(mailbox.createSmtpMailbox));
router.patch('/mailboxes/:id', validate(mailbox.updateMailboxSchema), asyncHandler(mailbox.updateMailbox));
router.post('/mailboxes/:id/default', asyncHandler(mailbox.setDefaultMailbox));
router.post('/mailboxes/:id/test', testSendRateLimiter, validate(mailbox.testSendSchema), asyncHandler(mailbox.testSendMailbox));
router.delete('/mailboxes/:id', asyncHandler(mailbox.deleteMailbox));

// API Keys
router.get('/api-keys', asyncHandler(apiKey.listApiKeys));
router.post('/api-keys', validate(apiKey.createApiKeySchema), asyncHandler(apiKey.createApiKey));
router.post('/api-keys/:id/revoke', asyncHandler(apiKey.revokeApiKey));

// Templates
router.get('/templates', asyncHandler(template.listTemplates));
router.get('/templates/:id', asyncHandler(template.getTemplate));
router.post('/templates', validate(template.createTemplateSchema), asyncHandler(template.createTemplate));
router.patch('/templates/:id', validate(template.updateTemplateSchema), asyncHandler(template.updateTemplate));
router.post('/templates/:id/test', testSendRateLimiter, validate(template.testTemplateSchema), asyncHandler(template.testSendTemplate));
router.delete('/templates/:id', asyncHandler(template.deleteTemplate));

// Emails / Logs / Playground
router.get('/emails', asyncHandler(email.listEmails));
router.get('/emails/:id', asyncHandler(email.getEmail));
router.post('/emails/send', testSendRateLimiter, validate(email.sendEmailSchema), asyncHandler(email.sendPlaygroundEmail));
router.post('/emails/:id/retry', asyncHandler(email.retryEmail));

// Webhooks & Suppression
router.get('/webhooks', asyncHandler(webhook.listWebhookEndpoints));
router.post('/webhooks', validate(webhook.createWebhookSchema), asyncHandler(webhook.createWebhookEndpoint));
router.patch('/webhooks/:id', validate(webhook.updateWebhookSchema), asyncHandler(webhook.updateWebhookEndpoint));
router.delete('/webhooks/:id', asyncHandler(webhook.deleteWebhookEndpoint));
router.get('/webhooks/deliveries', asyncHandler(webhook.listWebhookDeliveries));

router.get('/suppressions', asyncHandler(webhook.listSuppressions));
router.post('/suppressions', validate(webhook.createSuppressionSchema), asyncHandler(webhook.addSuppression));
router.delete('/suppressions/:id', asyncHandler(webhook.removeSuppression));

export default router;
