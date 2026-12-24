import { AppError } from '../../utils/errors.js';

const MAX_TOTAL_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Validates and normalizes base64 attachments from `/v1/emails`.
 * Returns { attachments, attachmentsMeta }.
 */
export function validateAttachments(rawAttachments = []) {
  if (!Array.isArray(rawAttachments) || rawAttachments.length === 0) {
    return { attachments: [], attachmentsMeta: [] };
  }

  let totalBytes = 0;
  const attachments = [];
  const attachmentsMeta = [];

  for (const att of rawAttachments) {
    if (!att || !att.filename || !att.content) {
      throw new AppError(
        'Each attachment must include filename and base64 content',
        400,
        'INVALID_ATTACHMENT'
      );
    }

    const cleanBase64 = String(att.content).replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    totalBytes += buffer.length;

    if (totalBytes > MAX_TOTAL_BYTES) {
      throw new AppError(
        'Total attachment size exceeds the 10 MB limit',
        413,
        'ATTACHMENT_TOO_LARGE'
      );
    }

    const contentType = att.content_type || att.contentType || 'application/octet-stream';
    const filename = String(att.filename).slice(0, 200);

    attachments.push({
      filename,
      content: buffer.toString('base64'),
      contentType,
      encoding: 'base64',
    });

    attachmentsMeta.push({
      filename,
      contentType,
      size: buffer.length,
    });
  }

  return { attachments, attachmentsMeta };
}
