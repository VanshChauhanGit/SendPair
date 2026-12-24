import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Send } from 'lucide-react';
import { Layout } from '../components/Layout';
import { CodeSnippetTabs } from '../components/CodeSnippetTabs';
import { api } from '../lib/api';

export function PlaygroundPage() {
  const [mailboxes, setMailboxes] = useState([]);
  const [mailboxId, setMailboxId] = useState('');
  const [to, setTo] = useState('recipient@example.com');
  const [subject, setSubject] = useState('Hello from SendPair 🚀');
  const [mode, setMode] = useState('html');
  const [html, setHtml] = useState(
    '<h2>Welcome to SendPair!</h2><p>This email was queued via the unified REST API.</p>'
  );
  const [text, setText] = useState('Hello!\n\nThis message was sent with **SendPair**.');
  const [sending, setSending] = useState(false);
  const [response, setResponse] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/api/mailboxes')
      .then((res) => {
        const list = res.mailboxes || [];
        setMailboxes(list);
        const def = list.find((m) => m.isDefault) || list[0];
        if (def) setMailboxId(def._id);
      })
      .catch(() => {});
  }, []);

  const handleSend = async (e) => {
    e.preventDefault();
    setSending(true);
    setError('');
    setResponse(null);
    try {
      const payload = {
        to: [to],
        subject,
        ...(mailboxId ? { mailbox_id: mailboxId } : {}),
        ...(mode === 'html' ? { html } : { text }),
      };
      const res = await api.post('/api/emails/send', payload);
      setResponse(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Layout
      title="Send Playground & Code Snippets"
      subtitle="Test live delivery through the queue and copy ready-to-run snippets for any stack."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form */}
        <div className="sp-card p-5 lg:col-span-5">
          <form onSubmit={handleSend} className="space-y-4">
            <div>
              <label className="sp-label">From Paired Mailbox</label>
              <select
                className="sp-input text-xs"
                value={mailboxId}
                onChange={(e) => setMailboxId(e.target.value)}
              >
                {mailboxes.length === 0 ? (
                  <option value="">No mailboxes paired yet</option>
                ) : (
                  mailboxes.map((mb) => (
                    <option key={mb._id} value={mb._id}>
                      {mb.label} ({mb.fromEmail})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="sp-label">Recipient (to) *</label>
              <input
                type="email"
                required
                className="sp-input font-mono text-xs"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </div>

            <div>
              <label className="sp-label">Subject *</label>
              <input
                type="text"
                required
                className="sp-input"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-600 dark:text-zinc-400">
                  Body Content
                </label>
                <div className="flex rounded-md border border-slate-200 p-0.5 text-[11px] dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setMode('html')}
                    className={`rounded px-2 py-0.5 ${
                      mode === 'html'
                        ? 'bg-brand text-white'
                        : 'text-slate-500 dark:text-zinc-400'
                    }`}
                  >
                    HTML
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('text')}
                    className={`rounded px-2 py-0.5 ${
                      mode === 'text'
                        ? 'bg-brand text-white'
                        : 'text-slate-500 dark:text-zinc-400'
                    }`}
                  >
                    Markdown / Text
                  </button>
                </div>
              </div>
              {mode === 'html' ? (
                <textarea
                  rows={6}
                  className="sp-input font-mono text-xs"
                  value={html}
                  onChange={(e) => setHtml(e.target.value)}
                />
              ) : (
                <textarea
                  rows={6}
                  className="sp-input font-mono text-xs"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              )}
            </div>

            <button
              type="submit"
              disabled={sending || mailboxes.length === 0}
              className="sp-btn-primary w-full py-2.5"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Queue Email (202 Accepted)
            </button>
          </form>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {response && (
            <div className="mt-4 overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/25 dark:bg-emerald-500/10">
              <div className="flex items-center gap-2 border-b border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 dark:border-emerald-500/25 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                HTTP 202 Accepted — Enqueued
              </div>
              <pre className="overflow-x-auto p-3 font-mono text-[11px] text-slate-800 dark:text-zinc-200">
                {JSON.stringify(response, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Code Snippets */}
        <div className="space-y-4 lg:col-span-7">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Copyable Integration Snippets
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Send from any web app, mobile app, or backend service with one endpoint.
            </p>
          </div>
          <CodeSnippetTabs
            to={to}
            subject={subject}
            html={mode === 'html' ? html : ''}
            text={mode === 'text' ? text : ''}
            mailboxId={mailboxId}
          />
        </div>
      </div>
    </Layout>
  );
}
