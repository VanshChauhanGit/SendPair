import dns from 'dns/promises';

const KNOWN_PROVIDERS = [
  {
    match: ['gmail.com', 'googlemail.com'],
    name: 'Gmail',
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    authType: 'app_password',
    tip: 'Use a 16-character Google App Password (requires 2-Step Verification), or connect instantly with Google OAuth.',
    oauthProvider: 'gmail_oauth',
  },
  {
    match: ['outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'office365.com'],
    name: 'Outlook / Microsoft 365',
    host: 'smtp.office365.com',
    port: 587,
    secure: false,
    authType: 'password',
    tip: 'Use STARTTLS on port 587. For Microsoft 365 accounts with modern auth enforced, connect with Microsoft OAuth.',
    oauthProvider: 'outlook_oauth',
  },
  {
    match: ['yahoo.com', 'ymail.com', 'rocketmail.com'],
    name: 'Yahoo Mail',
    host: 'smtp.mail.yahoo.com',
    port: 465,
    secure: true,
    authType: 'app_password',
    tip: 'Generate an App Password in Yahoo Account Security → Generate app password.',
    oauthProvider: null,
  },
  {
    match: ['zoho.com', 'zohomail.com', 'zoho.in', 'zoho.eu'],
    name: 'Zoho Mail',
    host: 'smtp.zoho.com',
    port: 465,
    secure: true,
    authType: 'app_password',
    tip: 'If 2FA is enabled on Zoho, create an App-Specific Password. For regional accounts (.eu/.in), update the host to smtp.zoho.eu or smtp.zoho.in.',
    oauthProvider: null,
  },
  {
    match: ['icloud.com', 'me.com', 'mac.com'],
    name: 'iCloud Mail',
    host: 'smtp.mail.me.com',
    port: 587,
    secure: false,
    authType: 'app_password',
    tip: 'Use an App-Specific Password from appleid.apple.com → Sign-In and Security.',
    oauthProvider: null,
  },
  {
    match: ['fastmail.com', 'fastmail.fm'],
    name: 'Fastmail',
    host: 'smtp.fastmail.com',
    port: 465,
    secure: true,
    authType: 'app_password',
    tip: 'Create an App Password in Fastmail Settings → Privacy & Security → Integrations.',
    oauthProvider: null,
  },
  {
    match: ['protonmail.com', 'proton.me', 'pm.me'],
    name: 'Proton Mail',
    host: 'smtp.protonmail.ch',
    port: 587,
    secure: false,
    authType: 'password',
    tip: 'Proton Mail requires Proton Mail Business SMTP submission token or Proton Bridge.',
    oauthProvider: null,
  },
];

export async function detectSmtpSettings(email) {
  if (!email || !email.includes('@')) {
    return {
      detected: false,
      providerName: 'Custom SMTP',
      host: '',
      port: 587,
      secure: false,
      authType: 'password',
      username: email || '',
      tip: 'Enter your SMTP server host, port, username, and password from your email provider.',
      oauthProvider: null,
    };
  }

  const domain = email.split('@')[1].toLowerCase().trim();

  for (const preset of KNOWN_PROVIDERS) {
    if (preset.match.includes(domain)) {
      return {
        detected: true,
        providerName: preset.name,
        host: preset.host,
        port: preset.port,
        secure: preset.secure,
        authType: preset.authType,
        username: email,
        tip: preset.tip,
        oauthProvider: preset.oauthProvider,
      };
    }
  }

  // Optional DNS MX lookup hint for custom domains (e.g. Google Workspace, Microsoft 365, Zoho)
  try {
    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('MX lookup timeout')), 2500)
    );
    const records = await Promise.race([dns.resolveMx(domain), timeout]);
    const mxHosts = (records || []).map((r) => r.exchange.toLowerCase());

    if (mxHosts.some((h) => h.includes('google.com') || h.includes('googlemail.com'))) {
      return {
        detected: true,
        providerName: 'Google Workspace',
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        authType: 'app_password',
        username: email,
        tip: 'Detected Google Workspace via DNS MX. Use a 16-character App Password or connect with Google OAuth.',
        oauthProvider: 'gmail_oauth',
      };
    }

    if (mxHosts.some((h) => h.includes('outlook.com') || h.includes('protection.outlook.com'))) {
      return {
        detected: true,
        providerName: 'Microsoft 365',
        host: 'smtp.office365.com',
        port: 587,
        secure: false,
        authType: 'password',
        username: email,
        tip: 'Detected Microsoft 365 via DNS MX. Use STARTTLS on port 587 or connect with Microsoft OAuth.',
        oauthProvider: 'outlook_oauth',
      };
    }

    if (mxHosts.some((h) => h.includes('zoho.'))) {
      return {
        detected: true,
        providerName: 'Zoho Workplace',
        host: 'smtp.zoho.com',
        port: 465,
        secure: true,
        authType: 'app_password',
        username: email,
        tip: 'Detected Zoho Mail via DNS MX. Use your Zoho App Password (adjust host if on .eu or .in).',
        oauthProvider: null,
      };
    }

    if (mxHosts.some((h) => h.includes('messagingengine.com'))) {
      return {
        detected: true,
        providerName: 'Fastmail Custom Domain',
        host: 'smtp.fastmail.com',
        port: 465,
        secure: true,
        authType: 'app_password',
        username: email,
        tip: 'Detected Fastmail via DNS MX. Use a Fastmail App Password.',
        oauthProvider: null,
      };
    }

    if (mxHosts.some((h) => h.includes('titan.email'))) {
      return {
        detected: true,
        providerName: 'Titan Email (Hostinger/Namecheap)',
        host: 'smtp.titan.email',
        port: 465,
        secure: true,
        authType: 'password',
        username: email,
        tip: 'Detected Titan Email via DNS MX. Use your mailbox password.',
        oauthProvider: null,
      };
    }
  } catch {
    // Non-fatal: fall through to manual custom SMTP config
  }

  return {
    detected: false,
    providerName: 'Custom SMTP',
    host: '',
    port: 587,
    secure: false,
    authType: 'password',
    username: email,
    tip: 'Works with cPanel, Hostinger, GoDaddy, Namecheap, Amazon SES SMTP, Mailgun, Brevo, Postfix, or any custom SMTP server.',
    oauthProvider: null,
  };
}
