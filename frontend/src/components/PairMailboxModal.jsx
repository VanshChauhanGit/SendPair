import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, Server, Sparkles } from 'lucide-react';
import { Modal } from './Modal';
import { api } from '../lib/api';

const INITIAL_FORM = {
  label: '',
  fromEmail: '',
  fromName: '',
  replyTo: '',
  host: '',
  port: 587,
  secure: false,
  authType: 'password',
  username: '',
  password: '',
  rejectUnauthorized: true,
  dailyLimit: 500,
  isDefault: false,
};

export function PairMailboxModal({ open, onClose, onSaved, editingMailbox = null }) {
  const [tab, setTab] = useState('smtp');
  const [form, setForm] = useState(INITIAL_FORM);
  const [detectInfo, setDetectInfo] = useState(null);
  const [detecting, setDetecting] = useState(false);
  const [oauthStatus, setOauthStatus] = useState({ gmail: false, outlook: false });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setDetectInfo(null);
    if (editingMailbox) {
      setTab('smtp');
      setForm({
        label: editingMailbox.label || '',
        fromEmail: editingMailbox.fromEmail || '',
        fromName: editingMailbox.fromName || '',
        replyTo: editingMailbox.replyTo || '',
        host: editingMailbox.smtpMeta?.host || '',
        port: editingMailbox.smtpMeta?.port || 587,
        secure: Boolean(editingMailbox.smtpMeta?.secure),
        authType: editingMailbox.smtpMeta?.authType || 'password',
        username: editingMailbox.smtpMeta?.username || editingMailbox.fromEmail || '',
        password: '',
        rejectUnauthorized: editingMailbox.smtpMeta?.rejectUnauthorized !== false,
        dailyLimit: editingMailbox.dailyLimit || 500,
        isDefault: Boolean(editingMailbox.isDefault),
      });
    } else {
      setForm(INITIAL_FORM);
    }

    api
      .get('/api/oauth/status')
      .then((res) => setOauthStatus(res))
      .catch(() => {});
  }, [open, editingMailbox]);

  const handleDetect = async (emailVal) => {
    const email = (emailVal ?? form.fromEmail).trim();
    if (!email || !email.includes('@')) return;
    setDetecting(true);
    try {
      const info = await api.get(`/api/mailboxes/detect?email=${encodeURIComponent(email)}`);
      setDetectInfo(info);
      setForm((prev) => ({
        ...prev,
        host: info.host || prev.host,
        port: info.port || prev.port,
        secure: info.secure ?? prev.secure,
        authType: info.authType || prev.authType,
        username: prev.username || info.username || email,
        label: prev.label || (info.detected ? `${info.providerName} (${email.split('@')[0]})` : prev.label),
      }));
    } catch {
      // ignore detection errors
    } finally {
      setDetecting(false);
    }
  };

  const handleOAuthStart = async (provider) => {
    setError('');
    try {
      const path = provider === 'gmail' ? '/api/oauth/gmail/start' : '/api/oauth/outlook/start';
      const data = await api.get(path);
      window.location.href = data.url;
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (editingMailbox) {
        const payload = {
          label: form.label,
          fromName: form.fromName,
          replyTo: form.replyTo,
          dailyLimit: Number(form.dailyLimit),
        };
        if (editingMailbox.provider === 'smtp') {
          payload.host = form.host;
          payload.port = Number(form.port);
          payload.secure = Boolean(form.secure);
          payload.username = form.username;
          payload.rejectUnauthorized = Boolean(form.rejectUnauthorized);
          if (form.password) payload.password = form.password;
        }
        await api.patch(`/api/mailboxes/${editingMailbox._id}`, payload);
      } else {
        await api.post('/api/mailboxes', {
          ...form,
          port: Number(form.port),
          dailyLimit: Number(form.dailyLimit),
        });
      }
      onSaved?.();
      onClose?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingMailbox ? `Edit Mailbox — ${editingMailbox.label}` : 'Pair an Email Account'}
      description="Connect Gmail, Outlook, Zoho, Yahoo, iCloud, Fastmail, cPanel, SES, Mailgun, or any custom SMTP server."
      maxWidth="max-w-xl"
    >
      {!editingMailbox && (
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-zinc-800 dark:bg-zinc-950">
          <button
            type="button"
            onClick={() => setTab('oauth')}
            className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-medium transition ${
              tab === 'oauth'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Quick Connect (OAuth)
          </button>
          <button
            type="button"
            onClick={() => setTab('smtp')}
            className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-medium transition ${
              tab === 'smtp'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400'
            }`}
          >
            <Server className="h-3.5 w-3.5" />
            Any Email (SMTP)
          </button>
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {tab === 'oauth' && !editingMailbox ? (
        <div className="space-y-3">
          <button
            type="button"
            disabled={!oauthStatus.gmail}
            onClick={() => handleOAuthStart('gmail')}
            className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left transition hover:border-brand hover:bg-brand-50/40 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-brand"
          >
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Connect Google / Gmail
              </div>
              <div className="text-xs text-slate-500 dark:text-zinc-400">
                {oauthStatus.gmail
                  ? 'One-click OAuth 2.0 via Gmail API (gmail.send scope)'
                  : 'OAuth env vars not configured — use "Any Email (SMTP)" with a 16-char App Password'}
              </div>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
              {oauthStatus.gmail ? 'Connect' : 'Unavailable'}
            </span>
          </button>

          <button
            type="button"
            disabled={!oauthStatus.outlook}
            onClick={() => handleOAuthStart('outlook')}
            className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left transition hover:border-brand hover:bg-brand-50/40 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-brand"
          >
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Connect Outlook / Microsoft 365
              </div>
              <div className="text-xs text-slate-500 dark:text-zinc-400">
                {oauthStatus.outlook
                  ? 'One-click OAuth 2.0 via Microsoft Graph (Mail.Send)'
                  : 'OAuth env vars not configured — use "Any Email (SMTP)" on smtp.office365.com:587'}
              </div>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
              {oauthStatus.outlook ? 'Connect' : 'Unavailable'}
            </span>
          </button>

          <p className="pt-1 text-center text-xs text-slate-500 dark:text-zinc-400">
            Using Zoho, Yahoo, iCloud, Fastmail, Hostinger, GoDaddy, cPanel, or Amazon SES?{' '}
            <button
              type="button"
              onClick={() => setTab('smtp')}
              className="font-medium text-brand hover:underline"
            >
              Switch to Any Email (SMTP)
            </button>
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="sp-label">Sender Email Address *</label>
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  disabled={Boolean(editingMailbox)}
                  placeholder="you@domain.com"
                  className="sp-input font-mono text-xs disabled:opacity-60"
                  value={form.fromEmail}
                  onChange={(e) => setForm({ ...form, fromEmail: e.target.value })}
                  onBlur={() => !editingMailbox && handleDetect(form.fromEmail)}
                />
                {!editingMailbox && (
                  <button
                    type="button"
                    onClick={() => handleDetect(form.fromEmail)}
                    className="sp-btn-secondary shrink-0 px-3 text-xs"
                  >
                    {detecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Detect'}
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="sp-label">Mailbox Label *</label>
              <input
                type="text"
                required
                placeholder="e.g. Support Inbox"
                className="sp-input"
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
              />
            </div>
          </div>

          {detectInfo && (
            <div className="flex items-start gap-2.5 rounded-lg border border-brand/20 bg-brand-50/70 p-3 text-xs text-slate-700 dark:border-brand/30 dark:bg-brand/10 dark:text-zinc-200">
              {detectInfo.detected ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              )}
              <div>
                <div className="font-semibold">
                  {detectInfo.detected
                    ? `Detected: ${detectInfo.providerName}`
                    : 'Custom SMTP Configuration'}
                </div>
                <p className="mt-0.5 text-slate-600 dark:text-zinc-400">{detectInfo.tip}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="sp-label">From Display Name</label>
              <input
                type="text"
                placeholder="Acme Support"
                className="sp-input"
                value={form.fromName}
                onChange={(e) => setForm({ ...form, fromName: e.target.value })}
              />
            </div>
            <div>
              <label className="sp-label">Reply-To (Optional)</label>
              <input
                type="email"
                placeholder="replies@domain.com"
                className="sp-input font-mono text-xs"
                value={form.replyTo}
                onChange={(e) => setForm({ ...form, replyTo: e.target.value })}
              />
            </div>
          </div>

          {(!editingMailbox || editingMailbox.provider === 'smtp') && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="sp-label">SMTP Host *</label>
                  <input
                    type="text"
                    required
                    placeholder="smtp.gmail.com"
                    className="sp-input font-mono text-xs"
                    value={form.host}
                    onChange={(e) => setForm({ ...form, host: e.target.value })}
                  />
                </div>
                <div>
                  <label className="sp-label">Port *</label>
                  <input
                    type="number"
                    required
                    placeholder="587"
                    className="sp-input font-mono text-xs"
                    value={form.port}
                    onChange={(e) => {
                      const p = Number(e.target.value);
                      setForm({ ...form, port: p, secure: p === 465 });
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="sp-label">SMTP Username *</label>
                  <input
                    type="text"
                    required
                    placeholder="you@domain.com"
                    className="sp-input font-mono text-xs"
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                  />
                </div>
                <div>
                  <label className="sp-label">
                    {editingMailbox ? 'New Password / App Password (optional)' : 'Password / App Password *'}
                  </label>
                  <input
                    type="password"
                    required={!editingMailbox}
                    placeholder={editingMailbox ? 'Leave blank to keep current' : '16-char app password or SMTP pass'}
                    className="sp-input font-mono text-xs"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-zinc-400">
                  <input
                    type="checkbox"
                    checked={form.secure}
                    onChange={(e) => setForm({ ...form, secure: e.target.checked })}
                    className="rounded border-slate-300 text-brand focus:ring-brand"
                  />
                  Use SSL/TLS (port 465)
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-zinc-400">
                  <input
                    type="checkbox"
                    checked={form.rejectUnauthorized}
                    onChange={(e) => setForm({ ...form, rejectUnauthorized: e.target.checked })}
                    className="rounded border-slate-300 text-brand focus:ring-brand"
                  />
                  Verify TLS certificate
                </label>
              </div>
            </>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="sp-label">Daily Sending Limit</label>
              <input
                type="number"
                min={1}
                max={100000}
                className="sp-input font-mono text-xs"
                value={form.dailyLimit}
                onChange={(e) => setForm({ ...form, dailyLimit: e.target.value })}
              />
            </div>
            {!editingMailbox && (
              <div className="flex items-end pb-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-zinc-400">
                  <input
                    type="checkbox"
                    checked={form.isDefault}
                    onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                    className="rounded border-slate-300 text-brand focus:ring-brand"
                  />
                  Set as workspace default mailbox
                </label>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4 dark:border-zinc-800">
            <button type="button" onClick={onClose} className="sp-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="sp-btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingMailbox ? 'Save Changes' : 'Verify & Pair'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
