import { WebhookEndpoint, WebhookDelivery } from '../../models/index.js';
import { decryptSecret, signWebhookPayload } from '../../utils/crypto.js';
import { logger } from '../../utils/logger.js';

export async function dispatchWebhookEvent(workspaceId, event, emailPayload) {
  try {
    const endpoints = await WebhookEndpoint.find({
      workspaceId,
      status: 'active',
      events: event,
    }).select('+encryptedSecret');

    if (!endpoints.length) return;

    const timestamp = Math.floor(Date.now() / 1000);
    const bodyObj = {
      id: `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      event,
      created_at: new Date().toISOString(),
      data: emailPayload,
    };
    const rawBody = JSON.stringify(bodyObj);

    await Promise.allSettled(
      endpoints.map(async (endpoint) => {
        let responseStatus = null;
        let success = false;
        let lastError = null;

        try {
          const secret = decryptSecret(endpoint.encryptedSecret);
          const signature = signWebhookPayload(secret, timestamp, rawBody);

          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 8000);

          try {
            const res = await fetch(endpoint.url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'User-Agent': 'SendPair-Webhooks/1.0',
                'X-SendPair-Event': event,
                'X-SendPair-Timestamp': String(timestamp),
                'X-SendPair-Signature': signature,
              },
              body: rawBody,
              signal: controller.signal,
            });
            responseStatus = res.status;
            success = res.ok;
            if (!res.ok) {
              lastError = `HTTP ${res.status} ${res.statusText}`;
            }
          } finally {
            clearTimeout(timer);
          }
        } catch (err) {
          lastError = err.name === 'AbortError' ? 'Request timed out (8s)' : err.message;
        }

        await WebhookDelivery.create({
          workspaceId,
          webhookId: endpoint._id,
          event,
          payload: bodyObj,
          responseStatus,
          success,
          attempts: 1,
          lastError,
        });
      })
    );
  } catch (err) {
    logger.error('Failed to dispatch webhook event', {
      workspaceId: String(workspaceId),
      event,
      error: err.message,
    });
  }
}
