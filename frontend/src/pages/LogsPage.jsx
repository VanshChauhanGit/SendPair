import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, RotateCcw, Search, X } from 'lucide-react';
import { Layout } from '../components/Layout';
import { StatusBadge } from '../components/StatusBadge';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/helpers';

export function LogsPage() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [retrying, setRetrying] = useState(false);

  const loadLogs = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '20' });
        if (statusFilter) params.set('status', statusFilter);
        if (search.trim()) params.set('search', search.trim());
        const res = await api.get(`/api/emails?${params.toString()}`);
        setLogs(res.data || []);
        setPagination(res.pagination || { page: 1, pages: 1, total: 0 });
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, search]
  );

  useEffect(() => {
    loadLogs(1);
  }, [loadLogs]);

  const openDetail = async (id) => {
    const res = await api.get(`/api/emails/${id}`);
    setSelected(res.email);
  };

  const handleRetry = async (id) => {
    setRetrying(true);
    try {
      await api.post(`/api/emails/${id}/retry`, {});
      await loadLogs(pagination.page);
      if (selected?._id === id) {
        const res = await api.get(`/api/emails/${id}`);
        setSelected(res.email);
      }
    } finally {
      setRetrying(false);
    }
  };

  return (
    <Layout
      title="Delivery Logs"
      subtitle="Search, inspect, and retry emails queued across your workspace."
      actions={
        <button type="button" onClick={() => loadLogs(pagination.page)} className="sp-btn-secondary">
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      }
    >
      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search recipient, sender, or subject..."
            className="sp-input pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="sp-input w-auto min-w-[140px]"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="sent">Sent</option>
          <option value="queued">Queued</option>
          <option value="processing">Processing</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      <div className="sp-card overflow-hidden">
        {loading ? (
          <div className="flex h-48 items-center justify-center text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : logs.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500 dark:text-zinc-400">
            No matching email logs found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">To</th>
                  <th className="px-5 py-3 font-medium">Subject</th>
                  <th className="px-5 py-3 font-medium">Mailbox</th>
                  <th className="px-5 py-3 font-medium">Latency</th>
                  <th className="px-5 py-3 font-medium">Created</th>
                  <th className="px-5 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-zinc-800">
                {logs.map((em) => (
                  <tr
                    key={em._id}
                    onClick={() => openDetail(em._id)}
                    className="cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-900/60"
                  >
                    <td className="px-5 py-3">
                      <StatusBadge status={em.status} />
                    </td>
                    <td className="max-w-[200px] truncate px-5 py-3 font-mono text-slate-800 dark:text-zinc-200">
                      {em.to?.join(', ')}
                    </td>
                    <td className="max-w-[240px] truncate px-5 py-3 text-slate-700 dark:text-zinc-300">
                      {em.subject}
                    </td>
                    <td className="px-5 py-3 text-slate-500 dark:text-zinc-400">
                      {em.mailboxId?.label || em.fromEmail}
                    </td>
                    <td className="px-5 py-3 font-mono text-slate-500 dark:text-zinc-400">
                      {em.latencyMs ? `${em.latencyMs}ms` : '—'}
                    </td>
                    <td className="px-5 py-3 text-slate-500 dark:text-zinc-400">
                      {formatDateTime(em.createdAt)}
                    </td>
                    <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      {(em.status === 'failed' || em.status === 'queued') && (
                        <button
                          type="button"
                          onClick={() => handleRetry(em._id)}
                          className="sp-btn-secondary px-2.5 py-1 text-[11px]"
                        >
                          <RotateCcw className="h-3 w-3" />
                          {em.status === 'queued' ? 'Send Now' : 'Retry'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination.pages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs text-slate-500 dark:border-zinc-800">
            <span>
              Page {pagination.page} of {pagination.pages} ({pagination.total} total)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => loadLogs(pagination.page - 1)}
                className="sp-btn-secondary px-3 py-1 text-xs"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.pages}
                onClick={() => loadLogs(pagination.page + 1)}
                className="sp-btn-secondary px-3 py-1 text-xs"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setSelected(null)} />
          <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-zinc-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  Email Delivery Details
                </h3>
                <p className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                  {selected._id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div className="flex items-center justify-between">
                <StatusBadge status={selected.status} />
                {selected.status === 'failed' && (
                  <button
                    type="button"
                    disabled={retrying}
                    onClick={() => handleRetry(selected._id)}
                    className="sp-btn-primary px-3 py-1.5 text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retry Delivery
                  </button>
                )}
              </div>

              {selected.error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  <div className="font-semibold">Error ({selected.errorCode || 'FAILED'})</div>
                  <div className="mt-1">{selected.error}</div>
                </div>
              )}

              <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 p-3 dark:border-zinc-800">
                <div>
                  <dt className="text-slate-500 dark:text-zinc-400">From</dt>
                  <dd className="mt-0.5 font-mono text-slate-900 dark:text-zinc-100">
                    {selected.fromEmail}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-zinc-400">Provider</dt>
                  <dd className="mt-0.5 font-mono text-slate-900 dark:text-zinc-100">
                    {selected.provider}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-500 dark:text-zinc-400">To</dt>
                  <dd className="mt-0.5 font-mono text-slate-900 dark:text-zinc-100">
                    {selected.to?.join(', ')}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-500 dark:text-zinc-400">Subject</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 dark:text-zinc-100">
                    {selected.subject}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-zinc-400">Attempts</dt>
                  <dd className="mt-0.5 font-mono">{selected.attempts}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-zinc-400">Latency</dt>
                  <dd className="mt-0.5 font-mono">
                    {selected.latencyMs ? `${selected.latencyMs}ms` : '—'}
                  </dd>
                </div>
                {selected.providerMessageId && (
                  <div className="col-span-2">
                    <dt className="text-slate-500 dark:text-zinc-400">Provider Message ID</dt>
                    <dd className="mt-0.5 break-all font-mono text-[11px]">
                      {selected.providerMessageId}
                    </dd>
                  </div>
                )}
              </dl>

              {selected.metadata && Object.keys(selected.metadata).length > 0 && (
                <div>
                  <div className="mb-1 font-medium text-slate-600 dark:text-zinc-400">Metadata</div>
                  <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-zinc-200">
                    {JSON.stringify(selected.metadata, null, 2)}
                  </pre>
                </div>
              )}

              {selected.htmlBody && (
                <div>
                  <div className="mb-1 font-medium text-slate-600 dark:text-zinc-400">
                    Rendered Preview
                  </div>
                  <div className="max-h-64 overflow-auto rounded-lg border border-slate-200 bg-white p-3 text-slate-900 dark:border-zinc-800">
                    <div dangerouslySetInnerHTML={{ __html: selected.htmlBody }} />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
