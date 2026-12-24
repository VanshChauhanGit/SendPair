import { classNames } from '../lib/helpers';

const STYLES = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20',
  sent: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20',
  queued: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20',
  processing: 'bg-brand-50 text-brand border-brand/20 dark:bg-brand/15 dark:text-indigo-300 dark:border-brand/30',
  paused: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700',
  revoked: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700',
  error: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-500/10 dark:text-red-400 dark:border-red-500/20',
  failed: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-500/10 dark:text-red-400 dark:border-red-500/20',
  default: 'bg-brand-50 text-brand border-brand/20 dark:bg-brand/15 dark:text-indigo-300 dark:border-brand/30',
};

const DOTS = {
  active: 'bg-emerald-500',
  sent: 'bg-emerald-500',
  queued: 'bg-amber-500',
  processing: 'bg-brand animate-pulse',
  paused: 'bg-slate-400',
  revoked: 'bg-slate-400',
  error: 'bg-red-500',
  failed: 'bg-red-500',
  default: 'bg-brand',
};

export function StatusBadge({ status, label }) {
  const key = String(status || '').toLowerCase();
  const display = label || (status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown');

  return (
    <span
      className={classNames(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        STYLES[key] || STYLES.paused
      )}
    >
      <span className={classNames('h-1.5 w-1.5 rounded-full', DOTS[key] || DOTS.paused)} />
      {display}
    </span>
  );
}
