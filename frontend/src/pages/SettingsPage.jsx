import { useState } from 'react';
import { CheckCircle2, Loader2, Moon, Sun } from 'lucide-react';
import { Layout } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../lib/api';

export function SettingsPage() {
  const { user, workspace, setUser, setWorkspace } = useAuth();
  const { theme, setTheme } = useTheme();

  const [name, setName] = useState(user?.name || '');
  const [wsName, setWsName] = useState(workspace?.name || '');
  const [dailyLimit, setDailyLimit] = useState(workspace?.dailyLimit || 1000);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      const [uRes, wRes] = await Promise.all([
        api.patch('/api/auth/profile', { name }),
        api.patch('/api/workspace', { name: wsName, dailyLimit: Number(dailyLimit) }),
      ]);
      setUser(uRes.user);
      setWorkspace(wRes.workspace);
      setSavedMsg('Settings saved successfully.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout title="Settings" subtitle="Manage your profile, workspace limits, and appearance.">
      <div className="max-w-2xl space-y-6">
        {savedMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            {savedMsg}
          </div>
        )}

        <form onSubmit={handleSave} className="sp-card p-6 space-y-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Profile & Workspace
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="sp-label">Full Name</label>
              <input
                type="text"
                required
                className="sp-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="sp-label">Email Address</label>
              <input
                type="email"
                disabled
                className="sp-input font-mono text-xs opacity-60"
                value={user?.email || ''}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="sp-label">Workspace Name</label>
              <input
                type="text"
                required
                className="sp-input"
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
              />
            </div>
            <div>
              <label className="sp-label">Workspace Daily Limit</label>
              <input
                type="number"
                min={10}
                max={1000000}
                className="sp-input font-mono text-xs"
                value={dailyLimit}
                onChange={(e) => setDailyLimit(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-zinc-800">
            <button type="submit" disabled={saving} className="sp-btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Changes
            </button>
          </div>
        </form>

        <div className="sp-card p-6">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Appearance</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
            Choose your preferred SendPair dashboard theme.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 max-w-sm">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-medium transition ${
                theme === 'light'
                  ? 'border-brand bg-brand-50 text-brand'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-zinc-800 dark:text-zinc-400'
              }`}
            >
              <Sun className="h-4 w-4" />
              Light Mode
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-medium transition ${
                theme === 'dark'
                  ? 'border-brand bg-brand/15 text-indigo-300'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-zinc-800 dark:text-zinc-400'
              }`}
            >
              <Moon className="h-4 w-4" />
              Dark Mode
            </button>
          </div>
        </div>
      </div>
    </Layout>
  );
}
