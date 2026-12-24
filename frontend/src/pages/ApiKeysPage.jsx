import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, KeyRound, Loader2, Plus, ShieldOff } from 'lucide-react';
import { Layout } from '../components/Layout';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';
import { api } from '../lib/api';
import { copyToClipboard, formatRelative } from '../lib/helpers';

const ALL_SCOPES = [
  { id: 'send:email', label: 'send:email', desc: 'Send & retry emails via /v1/emails' },
  { id: 'read:logs', label: 'read:logs', desc: 'Read delivery logs & status' },
  { id: 'read:mailboxes', label: 'read:mailboxes', desc: 'List allowed paired mailboxes' },
  { id: 'manage:templates', label: 'manage:templates', desc: 'List & create email templates' },
];

export function ApiKeysPage() {
  const [keys, setKeys] = useState([]);
  const [mailboxes, setMailboxes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [createdKey, setCreatedKey] = useState('');
  const [copied, setCopied] = useState(false);

  const [name, setName] = useState('');
  const [scopes, setScopes] = useState(['send:email', 'read:logs', 'read:mailboxes']);
  const [restrictMode, setRestrictMode] = useState('all');
  const [selectedMailboxIds, setSelectedMailboxIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [kRes, mRes] = await Promise.all([api.get('/api/api-keys'), api.get('/api/mailboxes')]);
      setKeys(kRes.apiKeys || []);
      setMailboxes(mRes.mailboxes || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleScope = (scopeId) => {
    setScopes((prev) =>
      prev.includes(scopeId) ? prev.filter((s) => s !== scopeId) : [...prev, scopeId]
    );
  };

  const toggleMailbox = (id) => {
    setSelectedMailboxIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    if (scopes.length === 0) return setError('Select at least one scope');
    if (restrictMode === 'specific' && selectedMailboxIds.length === 0) {
      return setError('Select at least one mailbox or switch to All Mailboxes');
    }
    setSaving(true);
    try {
      const res = await api.post('/api/api-keys', {
        name,
        scopes,
        allowedMailboxIds: restrictMode === 'specific' ? selectedMailboxIds : [],
      });
      setCreateOpen(false);
      setCreatedKey(res.rawKey);
      setName('');
      setRestrictMode('all');
      setSelectedMailboxIds([]);
      loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async (k) => {
    if (!window.confirm(`Revoke API key "${k.name}"? Any app using it will stop working immediately.`)) {
      return;
    }
    await api.post(`/api/api-keys/${k._id}/revoke`, {});
    loadData();
  };

  const handleCopyKey = async () => {
    await copyToClipboard(createdKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Layout
      title="API Keys"
      subtitle="Create scoped sp_live_ keys for web apps, mobile apps, and backend services."
      actions={
        <button type="button" onClick={() => setCreateOpen(true)} className="sp-btn-primary">
          <Plus className="h-4 w-4" />
          Create API Key
        </button>
      }
    >
      <div className="sp-card overflow-hidden">
        {loading ? (
          <div className="flex h-40 items-center justify-center text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : keys.length === 0 ? (
          <div className="flex flex-col items-center p-12 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <KeyRound className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              No API keys yet
            </h3>
            <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-zinc-400">
              Keys are SHA-256 hashed at rest and can be restricted to specific paired mailboxes.
            </p>
            <button type="button" onClick={() => setCreateOpen(true)} className="sp-btn-primary mt-4">
              Create your first API key
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-5 py-3 font-medium">Key Prefix</th>
                  <th className="px-5 py-3 font-medium">Scopes</th>
                  <th className="px-5 py-3 font-medium">Allowed Mailboxes</th>
                  <th className="px-5 py-3 font-medium">Last Used</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-zinc-800">
                {keys.map((k) => (
                  <tr key={k._id} className="hover:bg-slate-50 dark:hover:bg-zinc-900/50">
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-zinc-100">
                      {k.name}
                    </td>
                    <td className="px-5 py-3 font-mono text-slate-600 dark:text-zinc-300">
                      {k.keyPrefix}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap gap-1">
                        {k.scopes.map((s) => (
                          <span
                            key={s}
                            className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-5 py-3 text-slate-600 dark:text-zinc-400">
                      {!k.allowedMailboxIds?.length
                        ? 'All mailboxes'
                        : k.allowedMailboxIds.map((m) => m.label || m.fromEmail).join(', ')}
                    </td>
                    <td className="px-5 py-3 text-slate-500 dark:text-zinc-400">
                      {formatRelative(k.lastUsedAt)}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={k.revokedAt ? 'revoked' : 'active'} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      {!k.revokedAt && (
                        <button
                          type="button"
                          onClick={() => handleRevoke(k)}
                          className="sp-btn-danger"
                        >
                          <ShieldOff className="h-3 w-3" />
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Key Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create API Key"
        description="Configure scopes and restrict access to specific paired mailboxes if needed."
      >
        <form onSubmit={handleCreate} className="space-y-5">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}

          <div>
            <label className="sp-label">Key Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. iOS Mobile App, Billing Server"
              className="sp-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <label className="sp-label">Scopes</label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ALL_SCOPES.map((s) => (
                <label
                  key={s.id}
                  className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 p-2.5 hover:bg-slate-50 dark:border-zinc-800 dark:hover:bg-zinc-950"
                >
                  <input
                    type="checkbox"
                    checked={scopes.includes(s.id)}
                    onChange={() => toggleScope(s.id)}
                    className="mt-0.5 rounded border-slate-300 text-brand focus:ring-brand"
                  />
                  <div>
                    <div className="font-mono text-xs font-medium text-slate-900 dark:text-zinc-100">
                      {s.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-zinc-400">{s.desc}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="sp-label">Mailbox Access</label>
            <div className="mb-2 flex gap-4 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 text-slate-700 dark:text-zinc-300">
                <input
                  type="radio"
                  name="restrict"
                  checked={restrictMode === 'all'}
                  onChange={() => setRestrictMode('all')}
                  className="text-brand focus:ring-brand"
                />
                All paired mailboxes
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-slate-700 dark:text-zinc-300">
                <input
                  type="radio"
                  name="restrict"
                  checked={restrictMode === 'specific'}
                  onChange={() => setRestrictMode('specific')}
                  className="text-brand focus:ring-brand"
                />
                Specific mailboxes only
              </label>
            </div>

            {restrictMode === 'specific' && (
              <div className="space-y-1.5 rounded-lg border border-slate-200 p-3 dark:border-zinc-800">
                {mailboxes.length === 0 ? (
                  <div className="text-xs text-slate-500">No mailboxes paired yet.</div>
                ) : (
                  mailboxes.map((mb) => (
                    <label key={mb._id} className="flex cursor-pointer items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={selectedMailboxIds.includes(mb._id)}
                        onChange={() => toggleMailbox(mb._id)}
                        className="rounded border-slate-300 text-brand focus:ring-brand"
                      />
                      <span className="font-medium text-slate-800 dark:text-zinc-200">{mb.label}</span>
                      <span className="font-mono text-slate-500 dark:text-zinc-400">
                        ({mb.fromEmail})
                      </span>
                    </label>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-zinc-800">
            <button type="button" onClick={() => setCreateOpen(false)} className="sp-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="sp-btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Generate Key
            </button>
          </div>
        </form>
      </Modal>

      {/* One-Time Key Reveal Modal */}
      <Modal
        open={Boolean(createdKey)}
        onClose={() => setCreatedKey('')}
        title="Copy Your New API Key"
        description="For your security, this secret key will only be displayed once."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Store this key safely in your app&apos;s environment variables. You won&apos;t be able to view it again.</span>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
            <code className="min-w-0 flex-1 break-all font-mono text-xs text-slate-900 dark:text-zinc-100">
              {createdKey}
            </code>
            <button type="button" onClick={handleCopyKey} className="sp-btn-secondary shrink-0 px-3 py-1.5 text-xs">
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div className="flex justify-end">
            <button type="button" onClick={() => setCreatedKey('')} className="sp-btn-primary">
              I have saved this key
            </button>
          </div>
        </div>
      </Modal>
    </Layout>
  );
}
