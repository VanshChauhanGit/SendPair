import { useCallback, useEffect, useState } from 'react';
import { Ban, Check, Copy, Plus, Trash2, Webhook } from 'lucide-react';
import { Layout } from '../components/Layout';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';
import { api } from '../lib/api';
import { copyToClipboard, formatDateTime } from '../lib/helpers';

const EVENTS = ['email.queued', 'email.sent', 'email.failed'];

export function WebhooksPage() {
  const [endpoints, setEndpoints] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [suppressions, setSuppressions] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [newSecret, setNewSecret] = useState('');
  const [copied, setCopied] = useState(false);

  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [selectedEvents, setSelectedEvents] = useState(EVENTS);

  const [suppEmail, setSuppEmail] = useState('');
  const [suppReason, setSuppReason] = useState('manual');

  const loadAll = useCallback(async () => {
    const [epRes, delRes, supRes] = await Promise.all([
      api.get('/api/webhooks'),
      api.get('/api/webhooks/deliveries'),
      api.get('/api/suppressions'),
    ]);
    setEndpoints(epRes.webhooks || []);
    setDeliveries(delRes.deliveries || []);
    setSuppressions(supRes.suppressions || []);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateWebhook = async (e) => {
    e.preventDefault();
    const res = await api.post('/api/webhooks', {
      url,
      description,
      events: selectedEvents,
    });
    setCreateOpen(false);
    setUrl('');
    setDescription('');
    setNewSecret(res.signingSecret);
    loadAll();
  };

  const handleDeleteWebhook = async (id) => {
    if (!window.confirm('Delete this webhook endpoint?')) return;
    await api.del(`/api/webhooks/${id}`);
    loadAll();
  };

  const handleAddSuppression = async (e) => {
    e.preventDefault();
    await api.post('/api/suppressions', { email: suppEmail, reason: suppReason });
    setSuppEmail('');
    loadAll();
  };

  const handleRemoveSuppression = async (id) => {
    await api.del(`/api/suppressions/${id}`);
    loadAll();
  };

  return (
    <Layout
      title="Webhooks & Suppression"
      subtitle="Receive HMAC-SHA256 signed delivery events and block suppressed recipients."
      actions={
        <button type="button" onClick={() => setCreateOpen(true)} className="sp-btn-primary">
          <Plus className="h-4 w-4" />
          Add Webhook
        </button>
      }
    >
      <div className="space-y-6">
        {/* Webhook Endpoints */}
        <div className="sp-card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4 dark:border-zinc-800">
            <Webhook className="h-4 w-4 text-brand" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Webhook Endpoints
            </h2>
          </div>
          {endpoints.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-zinc-400">
              No webhook endpoints configured yet. Every delivery sends{' '}
              <code className="font-mono">X-SendPair-Signature</code>.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-zinc-800">
              {endpoints.map((ep) => (
                <div key={ep._id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-mono text-xs font-medium text-slate-900 dark:text-zinc-100">
                        {ep.url}
                      </span>
                      <StatusBadge status={ep.status} />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
                      <span className="font-mono">{ep.secretPreview}</span>
                      <span>•</span>
                      <span>{ep.events.join(', ')}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteWebhook(ep._id)}
                    className="sp-btn-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Suppression List */}
        <div className="sp-card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4 dark:border-zinc-800">
            <Ban className="h-4 w-4 text-red-500" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Suppression List
            </h2>
          </div>

          <form
            onSubmit={handleAddSuppression}
            className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3 dark:border-zinc-800 dark:bg-zinc-950/50"
          >
            <input
              type="email"
              required
              placeholder="bounce@example.com"
              className="sp-input max-w-xs font-mono text-xs"
              value={suppEmail}
              onChange={(e) => setSuppEmail(e.target.value)}
            />
            <select
              className="sp-input w-auto text-xs"
              value={suppReason}
              onChange={(e) => setSuppReason(e.target.value)}
            >
              <option value="manual">Manual block</option>
              <option value="hard_bounce">Hard bounce</option>
              <option value="invalid">Invalid address</option>
            </select>
            <button type="submit" className="sp-btn-secondary text-xs">
              <Plus className="h-3.5 w-3.5" />
              Suppress Email
            </button>
          </form>

          {suppressions.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-zinc-400">
              No suppressed emails. Suppressed addresses are automatically skipped on send.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-zinc-800">
              {suppressions.map((s) => (
                <div key={s._id} className="flex items-center justify-between px-5 py-3 text-xs">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-slate-800 dark:text-zinc-200">{s.email}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
                      {s.reason}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveSuppression(s._id)}
                    className="text-xs text-slate-400 hover:text-red-500"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Deliveries */}
        <div className="sp-card overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-zinc-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Recent Webhook Deliveries
            </h2>
          </div>
          {deliveries.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-zinc-400">
              No webhook deliveries recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">Event</th>
                    <th className="px-5 py-2.5 font-medium">Endpoint</th>
                    <th className="px-5 py-2.5 font-medium">Status</th>
                    <th className="px-5 py-2.5 font-medium">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-zinc-800">
                  {deliveries.map((d) => (
                    <tr key={d._id}>
                      <td className="px-5 py-2.5 font-mono text-slate-800 dark:text-zinc-200">
                        {d.event}
                      </td>
                      <td className="max-w-xs truncate px-5 py-2.5 font-mono text-slate-500 dark:text-zinc-400">
                        {d.webhookId?.url || 'Deleted endpoint'}
                      </td>
                      <td className="px-5 py-2.5">
                        <StatusBadge
                          status={d.success ? 'sent' : 'failed'}
                          label={d.responseStatus ? `HTTP ${d.responseStatus}` : 'Error'}
                        />
                      </td>
                      <td className="px-5 py-2.5 text-slate-500 dark:text-zinc-400">
                        {formatDateTime(d.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add Webhook Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add Webhook Endpoint">
        <form onSubmit={handleCreateWebhook} className="space-y-4">
          <div>
            <label className="sp-label">Endpoint URL *</label>
            <input
              type="url"
              required
              placeholder="https://api.yourapp.com/webhooks/sendpair"
              className="sp-input font-mono text-xs"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>
          <div>
            <label className="sp-label">Description (optional)</label>
            <input
              type="text"
              placeholder="Production delivery tracker"
              className="sp-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div>
            <label className="sp-label">Events</label>
            <div className="space-y-2">
              {EVENTS.map((evt) => (
                <label key={evt} className="flex cursor-pointer items-center gap-2 font-mono text-xs">
                  <input
                    type="checkbox"
                    checked={selectedEvents.includes(evt)}
                    onChange={() =>
                      setSelectedEvents((prev) =>
                        prev.includes(evt) ? prev.filter((x) => x !== evt) : [...prev, evt]
                      )
                    }
                    className="rounded border-slate-300 text-brand focus:ring-brand"
                  />
                  {evt}
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="sp-btn-secondary">
              Cancel
            </button>
            <button type="submit" className="sp-btn-primary">
              Create Endpoint
            </button>
          </div>
        </form>
      </Modal>

      {/* One-time Signing Secret Reveal */}
      <Modal
        open={Boolean(newSecret)}
        onClose={() => setNewSecret('')}
        title="Webhook Signing Secret"
        description="Use this secret to verify X-SendPair-Signature (HMAC-SHA256) headers."
        maxWidth="max-w-md"
      >
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
          <code className="min-w-0 flex-1 break-all font-mono text-xs">{newSecret}</code>
          <button
            type="button"
            onClick={async () => {
              await copyToClipboard(newSecret);
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="sp-btn-secondary shrink-0 px-3 py-1.5 text-xs"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </Modal>
    </Layout>
  );
}
