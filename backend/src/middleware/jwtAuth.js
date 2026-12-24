import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, Workspace } from '../models/index.js';
import { AppError } from '../utils/errors.js';

export const AUTH_COOKIE_NAME = 'sp_session';

export function signSessionToken(userId, workspaceId) {
  return jwt.sign({ sub: String(userId), wid: String(workspaceId) }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SECURE ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SECURE ? 'none' : 'lax',
    path: '/',
  });
}

export async function jwtAuth(req, res, next) {
  try {
    let token = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else if (req.cookies?.[AUTH_COOKIE_NAME]) {
      token = req.cookies[AUTH_COOKIE_NAME];
    }

    if (!token) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.JWT_SECRET);
    } catch {
      throw new AppError('Invalid or expired session token', 401, 'INVALID_TOKEN');
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      throw new AppError('Account not found', 401, 'UNAUTHORIZED');
    }

    const workspace = await Workspace.findOne({ _id: decoded.wid, ownerId: user._id });
    if (!workspace) {
      throw new AppError('Workspace not found', 401, 'WORKSPACE_NOT_FOUND');
    }

    req.user = user;
    req.workspace = workspace;
    next();
  } catch (err) {
    next(err);
  }
}
