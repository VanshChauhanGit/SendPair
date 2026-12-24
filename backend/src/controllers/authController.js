import { google } from 'googleapis';
import { z } from 'zod';
import { User, Workspace } from '../models/index.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { signOAuthState, verifyOAuthState } from '../utils/crypto.js';
import { clearAuthCookie, setAuthCookie, signSessionToken } from '../middleware/jwtAuth.js';

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100),
});

function createGoogleAuthClient() {
  const redirectUri =
    env.GOOGLE_AUTH_REDIRECT_URI || `${env.API_PUBLIC_URL}/api/auth/google/callback`;
  return new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    redirectUri
  );
}

function serializeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    avatar: user.avatar || '',
    authProvider: user.authProvider || 'google',
    isVerified: user.isVerified,
    createdAt: user.createdAt,
  };
}

export async function getGoogleAuthStatus(req, res) {
  res.json({
    enabled: env.isGoogleOAuthEnabled,
    redirectUri:
      env.GOOGLE_AUTH_REDIRECT_URI || `${env.API_PUBLIC_URL}/api/auth/google/callback`,
  });
}

export async function startGoogleLogin(req, res) {
  if (!env.isGoogleOAuthEnabled) {
    throw new AppError(
      'Google Sign-In is not configured yet. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env.',
      501,
      'GOOGLE_AUTH_NOT_CONFIGURED'
    );
  }

  const state = signOAuthState({
    purpose: 'auth_google',
    exp: Date.now() + 10 * 60 * 1000,
  });

  const client = createGoogleAuthClient();
  const url = client.generateAuthUrl({
    access_type: 'online',
    prompt: 'select_account',
    scope: ['openid', 'email', 'profile'],
    state,
  });

  res.json({ url });
}

export async function googleLoginCallback(req, res) {
  const { code, state, error } = req.query;
  const loginRedirect = `${env.APP_URL}/login`;

  if (error) {
    return res.redirect(
      `${loginRedirect}?auth_error=${encodeURIComponent(String(error))}`
    );
  }

  const stateData = verifyOAuthState(String(state || ''));
  if (!stateData || stateData.purpose !== 'auth_google' || !code) {
    return res.redirect(
      `${loginRedirect}?auth_error=${encodeURIComponent('Invalid or expired sign-in state. Please try again.')}`
    );
  }

  try {
    const client = createGoogleAuthClient();
    const { tokens } = await client.getToken(String(code));
    client.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: 'v2', auth: client });
    const { data: profile } = await oauth2.userinfo.get();

    if (!profile?.email) {
      return res.redirect(
        `${loginRedirect}?auth_error=${encodeURIComponent('Google did not return an email address.')}`
      );
    }

    const email = profile.email.toLowerCase();
    const name = (profile.name || email.split('@')[0]).trim().slice(0, 100);
    const avatar = profile.picture || '';
    const googleId = profile.id;

    let user = await User.findOne({ $or: [{ googleId }, { email }] });

    if (!user) {
      user = await User.create({
        name,
        email,
        googleId,
        avatar,
        authProvider: 'google',
        isVerified: Boolean(profile.verified_email ?? true),
      });
    } else {
      let dirty = false;
      if (!user.googleId && googleId) {
        user.googleId = googleId;
        dirty = true;
      }
      if (avatar && user.avatar !== avatar) {
        user.avatar = avatar;
        dirty = true;
      }
      if (name && !user.name) {
        user.name = name;
        dirty = true;
      }
      if (dirty) await user.save();
    }

    // Auto-create workspace on first Google signup
    let workspace = await Workspace.findOne({ ownerId: user._id });
    if (!workspace) {
      workspace = await Workspace.create({
        name: `${user.name.split(' ')[0]}'s Workspace`,
        ownerId: user._id,
        plan: 'free',
        dailyLimit: 1000,
      });
    }

    const token = signSessionToken(user._id, workspace._id);
    setAuthCookie(res, token);

    // Pass JWT in URL hash fragment so SPA stores it without exposing to servers/logs
    return res.redirect(`${env.APP_URL}/auth/callback#token=${encodeURIComponent(token)}`);
  } catch (err) {
    return res.redirect(
      `${loginRedirect}?auth_error=${encodeURIComponent(err.message || 'Google sign-in failed')}`
    );
  }
}

export async function logout(req, res) {
  clearAuthCookie(res);
  res.json({ ok: true });
}

export async function me(req, res) {
  res.json({
    user: serializeUser(req.user),
    workspace: {
      id: req.workspace._id,
      name: req.workspace.name,
      plan: req.workspace.plan,
      dailyLimit: req.workspace.dailyLimit,
      createdAt: req.workspace.createdAt,
    },
  });
}

export async function updateProfile(req, res) {
  req.user.name = req.body.name;
  await req.user.save();
  res.json({ user: serializeUser(req.user) });
}
