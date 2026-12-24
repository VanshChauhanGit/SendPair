import { useCallback, useEffect, useState } from 'react';
import { FileText, Loader2, Plus, Send, Trash2 } from 'lucide-react';
import { Layout } from '../components/Layout';
import { Modal } from '../components/Modal';
import { api } from '../lib/api';

const DEFAULT_TEMPLATE = {
  name: '',
  slug: '',
  subject: 'Welcome to {{company}}, {{name}}!',
  htmlBody: `<div style="font-family:Inter,sans-serif;max-width:540px;margin:0 auto;padding:24px;">
  <h2 style="color:#18181b;margin-bottom:8px;">Hey {{name}} 👋</h2>
  <p style="color:#52525b;line-height:1.6;">
    Welcome to <strong>{{company}}</strong>! Your account is ready to go.
  </p>
</div>`,
  textBody: 'Hey {{name}}, welcome to {{company}}! Your account is ready to go.',
};

export function TemplatesPage() {
  const [templates, setTemplates] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(DEFAULT_TEMPLATE);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [testOpen, setTestOpen] = useState(false);
  const [testTo, setTestTo] = useState('');
  const [testVars, setTestVars] = useState('{\n  "name": "Alex",\n  "company": "SendPair"\n}');
  const [testing, setTesting] = useState(false);

  const loadTemplates = useCallback(async () => {
    const res = await api.get('/api/templates');
    setTemplates(res.templates || []);
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const startNew = () => {
    setSelected(null);
    setForm(DEFAULT_TEMPLATE);
    setMessage(null);
  };

  const selectTemplate = (tpl) => {
    setSelected(tpl);
    setForm({
      name: tpl.name,
      slug: tpl.slug,
      subject: tpl.subject,
      htmlBody: tpl.htmlBody,
      textBody: tpl.textBody || '',
    });
    setMessage(null);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      if (selected) {
        const res = await api.patch(`/api/templates/${selected._id}`, form);
        setSelected(res.template);
        setMessage({ type: 'success', text: 'Template updated!' });
      } else {
        const res = await api.post('/api/templates', form);
        setSelected(res.template);
        setMessage({ type: 'success', text: 'Template created!' });
      }
      loadTemplates();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tpl) => {
    if (!window.confirm(`Delete template "${tpl.name}"?`)) return;
    await api.del(`/api/templates/${tpl._id}`);
    if (selected?._id === tpl._id) startNew();
    loadTemplates();
  };

  const handleTestSend = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setTesting(true);
    try {
      const variables = JSON.parse(testVars || '{}');
      await api.post(`/api/templates/${selected._id}/test`, { to: testTo, variables });
      setTestOpen(false);
      setMessage({ type: 'success', text: `Test email sent to ${testTo}!` });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setTesting(false);
    }
  };

  return (
    <Layout
      title="Templates"
      subtitle="Reusable HTML email templates with {{variable}} placeholders and live preview."
      actions={
        <button type="button" onClick={startNew} className="sp-btn-primary">
          <Plus className="h-4 w-4" />
          New Template
        </button>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sidebar list */}
        <div className="sp-card p-3 lg:col-span-3">
          <div className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-500">
            Saved Templates ({templates.length})
          </div>
          {templates.length === 0 ? (
            <div className="px-2 py-6 text-center text-xs text-slate-500 dark:text-zinc-400">
              No templates yet. Create one on the right.
            </div>
          ) : (
            <div className="space-y-1">
              {templates.map((tpl) => (
                <button
                  key={tpl._id}
                  type="button"
                  onClick={() => selectTemplate(tpl)}
                  className={`flex w-full items-start justify-between rounded-lg px-3 py-2 text-left transition ${
                    selected?._id === tpl._id
                      ? 'bg-brand-50 text-brand dark:bg-brand/15 dark:text-indigo-300'
                      : 'hover:bg-slate-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{tpl.name}</div>
                    <div className="truncate font-mono text-[10px] opacity-70">{tpl.slug}</div>
                  </div>
                  <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-60" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Split Editor + Live Preview */}
        <div className="space-y-4 lg:col-span-9">
          {message && (
            <div
              className={`rounded-lg border px-4 py-2.5 text-xs ${
                message.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300'
                  : 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-300'
              }`}
            >
              {message.text}
            </div>
          )}

          <form onSubmit={handleSave} className="sp-card p-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="sp-label">Template Name *</label>
                <input
                  type="text"
                  required
                  placeholder="Welcome Email"
                  className="sp-input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div>
                <label className="sp-label">Slug (used in API)</label>
                <input
                  type="text"
                  placeholder="welcome-email"
                  className="sp-input font-mono text-xs"
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="sp-label">Subject Line *</label>
              <input
                type="text"
                required
                className="sp-input"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div>
                <label className="sp-label">HTML Body (supports {`{{variables}}`})</label>
                <textarea
                  rows={12}
                  required
                  className="sp-input font-mono text-xs leading-relaxed"
                  value={form.htmlBody}
                  onChange={(e) => setForm({ ...form, htmlBody: e.target.value })}
                />
              </div>
              <div>
                <label className="sp-label">Live Preview</label>
                <div className="h-[248px] overflow-auto rounded-lg border border-slate-200 bg-white p-3 text-slate-900 dark:border-zinc-800">
                  <div dangerouslySetInnerHTML={{ __html: form.htmlBody }} />
                </div>
              </div>
            </div>

            <div>
              <label className="sp-label">Plain Text Fallback (optional)</label>
              <textarea
                rows={2}
                className="sp-input font-mono text-xs"
                value={form.textBody}
                onChange={(e) => setForm({ ...form, textBody: e.target.value })}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 dark:border-zinc-800">
              <div className="flex flex-wrap items-center gap-1.5">
                {selected?.variables?.map((v) => (
                  <span
                    key={v}
                    className="rounded bg-brand-50 px-2 py-0.5 font-mono text-[10px] text-brand dark:bg-brand/15 dark:text-indigo-300"
                  >
                    {`{{${v}}}`}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2">
                {selected && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleDelete(selected)}
                      className="sp-btn-danger py-2"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setTestOpen(true)}
                      className="sp-btn-secondary"
                    >
                      <Send className="h-4 w-4" />
                      Test Send
                    </button>
                  </>
                )}
                <button type="submit" disabled={saving} className="sp-btn-primary">
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {selected ? 'Save Changes' : 'Create Template'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <Modal
        open={testOpen}
        onClose={() => setTestOpen(false)}
        title={`Test Template — ${selected?.name || ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleTestSend} className="space-y-4">
          <div>
            <label className="sp-label">Recipient Email</label>
            <input
              type="email"
              required
              className="sp-input font-mono text-xs"
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
            />
          </div>
          <div>
            <label className="sp-label">Sample Variables (JSON)</label>
            <textarea
              rows={5}
              className="sp-input font-mono text-xs"
              value={testVars}
              onChange={(e) => setTestVars(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTestOpen(false)} className="sp-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={testing} className="sp-btn-primary">
              {testing && <Loader2 className="h-4 w-4 animate-spin" />}
              Send Test
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
