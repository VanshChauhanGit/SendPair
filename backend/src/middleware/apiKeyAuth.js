import { ApiKey, Workspace } from '../models/index.js';
import { hashApiKey } from '../utils/apiKey.js';
import { AppError } from '../utils/errors.js';

export async function apiKeyAuth(req, res, next) {
  try {
    let rawKey = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      rawKey = authHeader.slice(7).trim();
    } else if (req.headers['x-api-key']) {
      rawKey = String(req.headers['x-api-key']).trim();
    }

    if (!rawKey || !rawKey.startsWith('sp_live_')) {
      throw new AppError(
        'Missing or invalid API key. Pass Authorization: Bearer sp_live_... or X-API-Key header.',
        401,
        'INVALID_API_KEY'
      );
    }

    const keyHash = hashApiKey(rawKey);
    const apiKey = await ApiKey.findOne({ keyHash, revokedAt: null }).select('+keyHash');

    if (!apiKey) {
      throw new AppError('API key is invalid or has been revoked', 401, 'INVALID_API_KEY');
    }

    const workspace = await Workspace.findById(apiKey.workspaceId);
    if (!workspace) {
      throw new AppError('Workspace associated with this API key no longer exists', 401, 'WORKSPACE_NOT_FOUND');
    }

    // Fire-and-forget update of lastUsedAt
    ApiKey.updateOne({ _id: apiKey._id }, { $set: { lastUsedAt: new Date() } }).catch(() => {});

    req.apiKey = apiKey;
    req.workspace = workspace;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireScope(scope) {
  return (req, res, next) => {
    if (!req.apiKey || !req.apiKey.scopes.includes(scope)) {
      return next(
        new AppError(
          `This API key is missing the required "${scope}" scope`,
          403,
          'INSUFFICIENT_SCOPE'
        )
      );
    }
    next();
  };
}
