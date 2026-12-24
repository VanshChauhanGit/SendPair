import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  Pencil,
  Plus,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { PairMailboxModal } from '../components/PairMailboxModal';
import { api } from '../lib/api';
import { providerLabel } from '../lib/helpers';

export function MailboxesPage() {
  const [mailboxes, setMailboxes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pairOpen, setPairOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [testTarget, setTestTarget] = useState(null);
  const [testEmail, setTestEmail] = useState('');
  const [testBusy, setTestBusy] = useState(false);
  const [banner, setBanner] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const loadMailboxes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/mailboxes');
      setMailboxes(res.mailboxes || []);
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMailboxes();
  }, [loadMailboxes]);

  useEffect(() => {
    const oauth = searchParams.get('oauth');
    if (oauth === 'success') {
      setBanner({ type: 'success', text: `Successfully paired ${searchParams.get('provider') || 'OAuth'} mailbox!` });
      setSearchParams({});
    } else if (oauth === 'error') {
      setBanner({ type: 'error', text: searchParams.get('message') || 'OAuth pairing failed' });
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  const handleSetDefault = async (mb) => {
    try {
      await api.post(`/api/mailboxes/${mb._id}/default`, {});
      setBanner({ type: 'success', text: `"${mb.label}" is now the default mailbox.` });
      loadMailboxes();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  const handleDelete = async (mb) => {
    if (!window.confirm(`Disconnect "${mb.label}" (${mb.fromEmail})?`)) return;
    try {
      await api.del(`/api/mailboxes/${mb._id}`);
      setBanner({ type: 'success', text: `Disconnected "${mb.label}".` });
      loadMailboxes();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  const handleTestSend = async (e) => {
    e.preventDefault();
    if (!testTarget) return;
    setTestBusy(true);
    try {
      const res = await api.post(`/api/mailboxes/${testTarget._id}/test`, { to: testEmail });
      setBanner({
        type: 'success',
        text: `Test email delivered via ${testTarget.fromEmail} in ${res.latencyMs}ms!`,
      });
      setTestTarget(null);
      setTestEmail('');
      loadMailboxes();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setTestBusy(false);
    }
  };

  return (
    <Layout
      title="Paired Emails"
      subtitle="Pair any email provider via OAuth or universal SMTP and manage daily quotas."
      actions={
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setPairOpen(true);
          }}
          className="sp-btn-primary"
        >
          <Plus className="h-4 w-4" />
          Pair Email
        </button>
      }
    >
      {banner && (
        <div
          className={`mb-5 flex items-start justify-between gap-3 rounded-xl border p-3.5 text-xs ${
            banner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300'
              : 'border-red-200 bg-red-50 text-red-800 dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-300'
          }`}
        >
          <div className="flex items-start gap-2">
            {banner.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button type="button" onClick={() => setBanner(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex h-48 items-center justify-center text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : mailboxes.length === 0 ? (
        <div className="sp-card flex flex-col items-center justify-center p-12 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
            <Mail className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            No paired email accounts yet
          </h3>
          <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-zinc-400">
            Pair Gmail, Outlook/Microsoft 365, Zoho, Yahoo, iCloud, Fastmail, Hostinger, Amazon SES, or any custom SMTP server.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setPairOpen(true);
            }}
            className="sp-btn-primary mt-5"
          >
            <Plus className="h-4 w-4" />
            Pair your first email
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {mailboxes.map((mb) => {
            const pct = Math.min(100, Math.round((mb.dailySentCount / (mb.dailyLimit || 1)) * 100));
            return (
              <div key={mb._id} className="sp-card flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-zinc-100">
                          {mb.label}
                        </h3>
                        {mb.isDefault && <StatusBadge status="default" label="Default" />}
                        <StatusBadge status={mb.status} />
                      </div>
                      <div className="mt-1 truncate font-mono text-xs text-slate-500 dark:text-zinc-400">
                        {mb.fromEmail}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {providerLabel(mb.provider)}
                    </span>
                  </div>

                  {mb.provider === 'smtp' && mb.smtpMeta?.host && (
                    <div className="mt-2 font-mono text-[11px] text-slate-400 dark:text-zinc-500">
                      {mb.smtpMeta.host}:{mb.smtpMeta.port} • {mb.smtpMeta.secure ? 'SSL/TLS' : 'STARTTLS'}
                    </div>
                  )}

                  {mb.lastError && (
                    <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-[11px] text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                      {mb.lastError}
                    </div>
                  )}

                  <div className="mt-4">
                    <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                      <span>Daily Quota</span>
                      <span className="font-mono">
                        {mb.dailySentCount} / {mb.dailyLimit}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                      <div
                        className={`h-full rounded-full transition-all ${
                          pct > 90 ? 'bg-red-500' : pct > 70 ? 'bg-amber-500' : 'bg-brand'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setTestTarget(mb)}
                    className="sp-btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Test Send
                  </button>
                  {!mb.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(mb)}
                      className="sp-btn-secondary px-3 py-1.5 text-xs"
                    >
                      <Star className="h-3.5 w-3.5" />
                      Set Default
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(mb);
                      setPairOpen(true);
                    }}
                    className="sp-btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(mb)}
                    className="sp-btn-danger ml-auto"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Disconnect
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PairMailboxModal
        open={pairOpen}
        editingMailbox={editing}
        onClose={() => setPairOpen(false)}
        onSaved={() => {
          setBanner({
            type: 'success',
            text: editing ? 'Mailbox updated and verified.' : 'New email account paired and verified!',
          });
          loadMailboxes();
        }}
      />

      <Modal
        open={Boolean(testTarget)}
        onClose={() => setTestTarget(null)}
        title={`Send Test Email — ${testTarget?.label || ''}`}
        description={`Verify live delivery from ${testTarget?.fromEmail || ''}.`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleTestSend} className="space-y-4">
          <div>
            <label className="sp-label">Send test email to</label>
            <input
              type="email"
              required
              placeholder="recipient@example.com"
              className="sp-input font-mono text-xs"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTestTarget(null)} className="sp-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={testBusy} className="sp-btn-primary">
              {testBusy && <Loader2 className="h-4 w-4 animate-spin" />}
              Send Test
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
