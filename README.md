# SendPair

> **Pair any email. Send from anywhere.**

SendPair is a standalone, multi-tenant SaaS application that lets developers create a workspace, pair one or multiple email accounts of **any provider** (Gmail, Outlook/Microsoft 365, Zoho, Yahoo, iCloud, Fastmail, cPanel/Hostinger/GoDaddy, Amazon SES SMTP, Mailgun/SendGrid SMTP, or any custom SMTP server), generate scoped `sp_live_...` API keys, and send emails from any web app, mobile app, or backend system through one unified REST API.

---

## Features

- **Universal Email Pairing:** Smart SMTP auto-detection (`GET /api/mailboxes/detect?email=...`) with optional DNS MX lookup hints, universal Nodemailer SMTP verification with human-readable error translation, plus optional Gmail OAuth 2.0 (`gmail.send`) and Outlook/Microsoft 365 OAuth 2.0 (`Mail.Send`).
- **Multi-Tenant & Multi-Mailbox:** Each account owns a Workspace with multiple paired mailboxes and scoped API keys that can access all mailboxes or be locked to specific ones.
- **Public Sending REST API (`/v1/*`):**
  - `POST /v1/emails` (returns `202 Accepted`, supports `Idempotency-Key`, templates, Markdown→HTML, base64 attachments up to 10MB, suppression checks, recipient cap 50, quota enforcement)
  - `GET /v1/mailboxes`
  - `GET /v1/emails` & `GET /v1/emails/:id`
  - `POST /v1/emails/:id/retry`
  - `GET /v1/templates` & `POST /v1/templates`
- **Async BullMQ Worker:** Decrypts credentials in memory **only** at send time, handles UTC daily quota resets, retries transient failures with exponential backoff (`5s`, `25s`, `125s`), never retries permanent auth failures (marks mailbox `error`), and delivers HMAC-SHA256 signed webhooks (`X-SendPair-Signature`).
- **Security by Design:** AES-256-GCM encryption (`iv:authTag:ciphertext`), SHA-256 hashed API keys (shown once on creation), strict workspace isolation on every query, Zod validation, Helmet, CORS, and rate limiting.
- **Developer-First Dashboard:** Light & Dark mode toggle, Recharts 7-day volume chart, Quick-Start checklist, Pair Email modal, API Keys, Templates split editor with live HTML preview, Send Playground with cURL/Node/Python/Flutter/Swift snippets, Delivery Logs drawer with Retry, Webhooks & Suppression management, and Settings.

---

## Project Structure

```text
SendPair/
├── backend/
│   ├── src/
│   │   ├── config/          # env.js (validated), db.js, redis.js
│   │   ├── models/          # Mongoose models (9 collections)
│   │   ├── middleware/      # jwtAuth, apiKeyAuth, rateLimiter, validate, errorHandler
│   │   ├── controllers/     # auth, workspace, mailbox, apiKey, template, email, webhook, analytics
│   │   ├── routes/          # /api/* (dashboard) and /v1/* (public sending API)
│   │   ├── services/
│   │   │   ├── providers/   # smtpProvider, gmailOAuthProvider, outlookOAuthProvider, smtpAutoDetect
│   │   │   ├── queue/       # emailQueue (BullMQ), emailWorker, webhookDispatcher
│   │   │   └── email/       # templateRenderer, markdownToHtml, attachmentValidator
│   │   └── utils/           # crypto (AES-256-GCM), apiKey (sp_live_...), logger, errors
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/      # Layout, Sidebar, Logo, ThemeToggle, StatusBadge, CodeSnippetTabs, Modal, PairMailboxModal
│   │   ├── context/         # AuthContext, ThemeContext
│   │   ├── lib/             # api client, helpers
│   │   ├── pages/           # Auth, Overview, Mailboxes, ApiKeys, Templates, Playground, Logs, Webhooks, Settings
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
├── docker-compose.yml       # MongoDB 7 + Redis 7
└── README.md
```

---

## Prerequisites

- **Node.js** 20+ (tested on v24)
- **Docker** (for local MongoDB + Redis) or your own MongoDB & Redis instances

---

## Quick Start

### 1. Start MongoDB & Redis

```bash
docker compose up -d
```

### 2. Configure Backend Environment

```bash
cp backend/.env.example backend/.env
```

Generate strong secrets for `JWT_SECRET` and `ENCRYPTION_KEY`:

```bash
# Generate ENCRYPTION_KEY (exact 64 hex chars = 32 bytes for AES-256-GCM)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Generate JWT_SECRET
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Paste both values into `backend/.env`.

*(Optional)* To enable one-click OAuth pairing:
- **Gmail OAuth:** Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (redirect URI: `http://localhost:4000/api/oauth/gmail/callback`).
- **Outlook / Microsoft 365 OAuth:** Set `MICROSOFT_CLIENT_ID` and `MICROSOFT_CLIENT_SECRET` (redirect URI: `http://localhost:4000/api/oauth/outlook/callback`).

If omitted, OAuth buttons gracefully show as unavailable and **Any Email (SMTP)** works out of the box for Gmail/Yahoo/iCloud/Zoho App Passwords and all custom SMTP servers.

### 3. Install Dependencies & Run

In terminal 1 (Backend API + inline BullMQ worker):
```bash
cd backend
npm install
npm run dev
```
*(Optional: set `RUN_INLINE_WORKER=false` in `backend/.env` and run `npm run worker` as a dedicated process.)*

In terminal 2 (Frontend Dashboard):
```bash
cp frontend/.env.example frontend/.env
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser!

---

## Quick-Start `curl` Example

1. Sign up in the dashboard (a Workspace is created automatically).
2. Go to **Paired Emails → Pair Email** and connect any email account.
3. Go to **API Keys → Create API Key** and copy your `sp_live_...` key.
4. Send an email from anywhere:

```bash
curl -X POST "http://localhost:4000/v1/emails" \
  -H "Authorization: Bearer sp_live_YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: welcome-user-123" \
  -d '{
    "to": ["recipient@example.com"],
    "subject": "Hello from SendPair",
    "html": "<h1>It works!</h1><p>Sent through SendPair unified API.</p>"
  }'
```

Expected response (`202 Accepted`):

```json
{
  "id": "676a...",
  "status": "queued",
  "mailbox_id": "676a...",
  "from": "you@domain.com",
  "to": ["recipient@example.com"],
  "subject": "Hello from SendPair",
  "provider": "smtp",
  "idempotent_replay": false,
  "created_at": "2026-12-24T07:00:00.000Z"
}
```

---

## Webhook Signature Verification

SendPair signs every webhook request with HMAC-SHA256 in the `X-SendPair-Signature` header:

```text
X-SendPair-Signature: t=1735023600,v1=<hex-hmac-sha256>
```

Verify in Node.js:

```js
import crypto from 'crypto';

function verifySendPairSignature(secret, header, rawBody) {
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=')));
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${parts.t}.${rawBody}`)
    .digest('hex');
  return crypto.timingSafeEqual(Buffer.from(parts.v1), Buffer.from(expected));
}
```

---

## License

MIT
