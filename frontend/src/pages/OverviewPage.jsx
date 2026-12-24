import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Circle,
  KeyRound,
  Mail,
  Send,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Layout } from '../components/Layout';
import { StatusBadge } from '../components/StatusBadge';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/helpers';

export function OverviewPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/api/analytics/overview')
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const kpis = data?.kpis || {
    totalSent: 0,
    totalFailed: 0,
    totalQueued: 0,
    deliveryRate: 100,
    activeMailboxes: 0,
    totalMailboxes: 0,
    activeApiKeys: 0,
  };

  const checklist = data?.checklist || {
    hasMailbox: false,
    hasApiKey: false,
    hasSentEmail: false,
  };

  const steps = [
    {
      done: checklist.hasMailbox,
      title: '1. Pair an email account',
      desc: 'Connect Gmail, Outlook, Zoho, or any custom SMTP server.',
      to: '/mailboxes',
      cta: 'Pair Email',
    },
    {
      done: checklist.hasApiKey,
      title: '2. Create a scoped API key',
      desc: 'Generate a sp_live_ key locked to all or specific mailboxes.',
      to: '/api-keys',
      cta: 'Create Key',
    },
    {
      done: checklist.hasSentEmail,
      title: '3. Send your first email',
      desc: 'Test live delivery via the Playground or POST /v1/emails.',
      to: '/playground',
      cta: 'Open Playground',
    },
  ];

  return (
    <Layout
      title="Overview"
      subtitle="Workspace health, 7-day volume, and quick-start guide."
      actions={
        <Link to="/playground" className="sp-btn-primary">
          <Send className="h-4 w-4" />
          Send Email
        </Link>
      }
    >
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sp-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-zinc-400">
            Emails Sent
            <Send className="h-4 w-4 text-brand" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-zinc-100">
            {loading ? '—' : kpis.totalSent.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            {kpis.totalQueued} queued • {kpis.totalFailed} failed
          </div>
        </div>

        <div className="sp-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-zinc-400">
            Delivery Rate
            <TrendingUp className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-zinc-100">
            {loading ? '—' : `${kpis.deliveryRate}%`}
          </div>
          <div className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
            Across all paired senders
          </div>
        </div>

        <div className="sp-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-zinc-400">
            Paired Mailboxes
            <Mail className="h-4 w-4 text-brand" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-zinc-100">
            {loading ? '—' : kpis.activeMailboxes}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            {kpis.totalMailboxes} total connected
          </div>
        </div>

        <div className="sp-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-zinc-400">
            Active API Keys
            <KeyRound className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-zinc-100">
            {loading ? '—' : kpis.activeApiKeys}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Scoped workspace keys
          </div>
        </div>
      </div>

      {/* Chart + Quick Start */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="sp-card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                7-Day Send Volume
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Delivered vs. failed messages (UTC)
              </p>
            </div>
            <Activity className="h-4 w-4 text-slate-400" />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.chart || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" opacity={0.18} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#71717a' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#71717a' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#18181b',
                    border: '1px solid #27272a',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#f4f4f5',
                  }}
                />
                <Bar dataKey="sent" name="Sent" fill="#5B4DF5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="failed" name="Failed" fill="#EF4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="sp-card p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Quick-Start Checklist
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
            Go live in under 2 minutes.
          </p>

          <div className="mt-4 space-y-3">
            {steps.map((s) => (
              <Link
                key={s.title}
                to={s.to}
                className="group flex items-start gap-3 rounded-lg border border-slate-200 p-3 transition hover:border-brand/50 hover:bg-brand-50/30 dark:border-zinc-800 dark:hover:border-brand/50 dark:hover:bg-brand/5"
              >
                {s.done ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                ) : (
                  <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300 dark:text-zinc-600" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                    {s.title}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">{s.desc}</p>
                  <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-brand group-hover:underline">
                    {s.cta} <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Emails */}
      <div className="sp-card mt-6 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-zinc-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Recent Deliveries
          </h2>
          <Link to="/logs" className="text-xs font-medium text-brand hover:underline">
            View all logs →
          </Link>
        </div>
        {!data?.recentEmails?.length ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-zinc-400">
            No emails sent yet. Head to the{' '}
            <Link to="/playground" className="font-medium text-brand hover:underline">
              Playground
            </Link>{' '}
            to send your first message.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 font-medium">Recipient</th>
                  <th className="px-5 py-2.5 font-medium">Subject</th>
                  <th className="px-5 py-2.5 font-medium">Mailbox</th>
                  <th className="px-5 py-2.5 font-medium">Sent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-zinc-800">
                {data.recentEmails.map((em) => (
                  <tr key={em._id} className="hover:bg-slate-50 dark:hover:bg-zinc-900/60">
                    <td className="px-5 py-3">
                      <StatusBadge status={em.status} />
                    </td>
                    <td className="px-5 py-3 font-mono text-slate-800 dark:text-zinc-200">
                      {em.to?.join(', ')}
                    </td>
                    <td className="max-w-xs truncate px-5 py-3 text-slate-700 dark:text-zinc-300">
                      {em.subject}
                    </td>
                    <td className="px-5 py-3 text-slate-500 dark:text-zinc-400">
                      {em.mailboxId?.label || em.fromEmail}
                    </td>
                    <td className="px-5 py-3 text-slate-500 dark:text-zinc-400">
                      {formatDateTime(em.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Layout>
  );
}
