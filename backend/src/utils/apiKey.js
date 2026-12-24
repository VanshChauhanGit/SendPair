import crypto from 'crypto';
import { sha256Hex } from './crypto.js';

const KEY_PREFIX = 'sp_live_';

export function generateApiKey() {
  const random = crypto.randomBytes(24).toString('base64url');
  const rawKey = `${KEY_PREFIX}${random}`;
  const keyHash = sha256Hex(rawKey);
  const keyPrefix = `${rawKey.slice(0, 14)}...`;
  return { rawKey, keyHash, keyPrefix };
}

export function hashApiKey(rawKey) {
  return sha256Hex(rawKey);
}

export const API_SCOPES = [
  'send:email',
  'read:logs',
  'read:mailboxes',
  'manage:templates',
];
