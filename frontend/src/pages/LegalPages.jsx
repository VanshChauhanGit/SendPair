import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Logo } from '../components/Logo';
import { ThemeToggle } from '../components/ThemeToggle';

function LegalShell({ title, updated, children }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/80 backdrop-blur dark:border-zinc-800/80 dark:bg-zinc-950/80">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-5 sm:px-8">
          <Link to="/">
            <Logo />
          </Link>
          <div className="flex items-center gap-2.5">
            <Link to="/" className="sp-btn-secondary px-3 py-1.5 text-xs">
              <ArrowLeft className="h-3.5 w-3.5" />
              Home
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
        <div className="sp-card p-7 sm:p-10">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand dark:bg-brand/15 dark:text-indigo-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Last updated: {updated}
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h1>
          <div className="mt-6 space-y-6 text-sm leading-relaxed text-slate-600 dark:text-zinc-300">
            {children}
          </div>
        </div>
      </main>

      <footer className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-5 pb-12 text-xs text-slate-500 dark:text-zinc-400 sm:px-8">
        <span>© 2026 SendPair</span>
        <div className="flex gap-5">
          <Link to="/privacy" className="hover:text-slate-900 dark:hover:text-white">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:text-slate-900 dark:hover:text-white">
            Terms of Service
          </Link>
        </div>
      </footer>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <LegalShell title="Privacy Policy" updated="December 24, 2026">
      <section>
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          1. Information We Collect
        </h2>
        <p className="mt-2">
          When you sign in with Google, SendPair receives your basic profile information
          (name, email address, and profile avatar) solely to create and authenticate your
          workspace account. When you optionally pair an email account, we store the connection
          metadata and encrypted credentials required to send emails on your behalf.
        </p>
      </section>

      <section>
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          2. How We Use Google User Data
        </h2>
        <p className="mt-2">
          SendPair uses Google OAuth 2.0 solely to authenticate your login session
          (<code>openid</code>, <code>email</code>, <code>profile</code>) and, if you explicitly
          connect Gmail sending, to send transactional emails requested by your applications
          (<code>gmail.send</code>). We never read your inbox, never sell your data, and never
          use Google data for advertising.
        </p>
      </section>

      <section>
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          3. Security &amp; Encryption
        </h2>
        <p className="mt-2">
          All SMTP passwords, OAuth access/refresh tokens, and webhook secrets are encrypted at
          rest using AES-256-GCM and decrypted in memory strictly when sending an email. API keys
          are hashed with SHA-256 and never stored in plaintext.
        </p>
      </section>

      <section>
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          4. Data Retention &amp; Deletion
        </h2>
        <p className="mt-2">
          You can disconnect any paired mailbox, revoke API keys, or revoke SendPair&apos;s access
          from your Google Account security settings at any time. To request full account
          deletion, contact{' '}
          <a href="mailto:Vanshchauhan1106@gmail.com" className="text-brand hover:underline">
            Vanshchauhan1106@gmail.com
          </a>
          .
        </p>
      </section>
    </LegalShell>
  );
}

export function TermsPage() {
  return (
    <LegalShell title="Terms of Service" updated="December 24, 2026">
      <section>
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          1. Acceptance of Terms
        </h2>
        <p className="mt-2">
          By accessing or using SendPair, you agree to be bound by these Terms of Service and all
          applicable laws governing electronic communications.
        </p>
      </section>

      <section>
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          2. Acceptable Use
        </h2>
        <p className="mt-2">
          You may only use SendPair to send legitimate, permission-based transactional or
          application emails. Sending spam, phishing messages, malware, or unsolicited bulk
          emails is strictly prohibited and may result in immediate account suspension.
        </p>
      </section>

      <section>
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          3. Your Responsibilities
        </h2>
        <p className="mt-2">
          You are responsible for keeping your API keys secure, complying with your connected
          email provider&apos;s sending limits and policies (such as Gmail, Outlook, Zoho, or
          custom SMTP providers), and honoring recipient suppression requests.
        </p>
      </section>

      <section>
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          4. Service Availability &amp; Contact
        </h2>
        <p className="mt-2">
          SendPair is provided &ldquo;as is&rdquo; without warranties of uninterrupted delivery,
          since final delivery depends on third-party email providers. For questions, contact{' '}
          <a href="mailto:Vanshchauhan1106@gmail.com" className="text-brand hover:underline">
            Vanshchauhan1106@gmail.com
          </a>
          .
        </p>
      </section>
    </LegalShell>
  );
}
