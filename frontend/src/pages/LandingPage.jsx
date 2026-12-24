import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bell,
  CheckCircle2,
  Code2,
  KeyRound,
  Layers,
  Lock,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Webhook,
  Zap,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { Reveal } from '../components/Reveal';
import { ThemeToggle } from '../components/ThemeToggle';
import { CodeSnippetTabs } from '../components/CodeSnippetTabs';
import { useAuth } from '../context/AuthContext';

const PROVIDERS = [
  'Gmail & Workspace',
  'Outlook / Microsoft 365',
  'Zoho Mail',
  'Yahoo Mail',
  'iCloud Mail',
  'Fastmail',
  'Amazon SES SMTP',
  'Mailgun SMTP',
  'SendGrid SMTP',
  'cPanel / Roundcube',
  'Hostinger',
  'GoDaddy',
  'Custom SMTP',
];

const STEPS = [
  {
    step: '01',
    icon: Mail,
    title: 'Pair any email account',
    desc: 'Connect Gmail or Outlook in one click with OAuth 2.0, or enter any email for instant SMTP auto-detection with DNS MX lookup.',
    accent: 'from-brand/20 to-violet-500/10 text-brand',
  },
  {
    step: '02',
    icon: KeyRound,
    title: 'Generate scoped API keys',
    desc: 'Create sp_live_ keys hashed with SHA-256. Allow access to all paired mailboxes or lock each key to specific senders.',
    accent: 'from-emerald-500/20 to-teal-500/10 text-emerald-500',
  },
  {
    step: '03',
    icon: Send,
    title: 'Send from anywhere',
    desc: 'Fire one POST /v1/emails call from React, Node, Python, Flutter, or Swift. BullMQ queues, retries, and signs webhooks automatically.',
    accent: 'from-amber-500/20 to-orange-500/10 text-amber-500',
  },
];

const ANALYTICS_BARS = [42, 68, 54, 86, 62, 95, 74, 88, 60, 79];

const TEMPLATE_PREVIEWS = [
  {
    title: 'Welcome Email',
    icon: UserPlus,
    badgeBg: 'bg-blue-500/15 text-blue-500',
    btnBg: 'bg-brand',
  },
  {
    title: 'OTP Verification',
    icon: KeyRound,
    badgeBg: 'bg-violet-500/15 text-violet-500',
    btnBg: 'bg-violet-600',
  },
  {
    title: 'Password Reset',
    icon: RefreshCw,
    badgeBg: 'bg-fuchsia-500/15 text-fuchsia-500',
    btnBg: 'bg-brand',
  },
  {
    title: 'App Notification',
    icon: Bell,
    badgeBg: 'bg-rose-500/15 text-rose-500',
    btnBg: 'bg-emerald-500',
  },
];

const FEATURES = [
  {
    icon: Zap,
    title: 'Smart SMTP Auto-Detect',
    desc: 'Automatically detects host, port, and TLS mode for Gmail, Outlook, Zoho, Yahoo, iCloud, Fastmail, plus DNS MX hints for custom domains.',
  },
  {
    icon: Layers,
    title: 'Multi-Tenant & Multi-Mailbox',
    desc: 'One workspace can pair unlimited email accounts across providers and restrict every API key to its own allowed sender list.',
  },
  {
    icon: RefreshCw,
    title: 'BullMQ Retries & Backoff',
    desc: 'Instant 202 Accepted responses backed by Redis. Transient failures retry at 5s → 25s → 125s; permanent auth errors alert immediately.',
  },
  {
    icon: Code2,
    title: 'Templates & Live Preview',
    desc: 'Author reusable HTML emails with {{variable}} placeholders, XSS-safe escaping, Markdown-to-HTML fallback, and one-click test sends.',
  },
  {
    icon: Webhook,
    title: 'Signed Webhooks & Suppression',
    desc: 'Real-time email.queued, email.sent, and email.failed events signed with HMAC-SHA256 (X-SendPair-Signature) plus bounce suppression.',
  },
  {
    icon: Lock,
    title: 'AES-256-GCM Zero-Trust Vault',
    desc: 'SMTP passwords and OAuth refresh tokens are encrypted at rest and decrypted in memory strictly at delivery time. Never logged or exposed.',
  },
];

function AnimatedAnalyticsCard() {
  const cardRef = useRef(null);
  const [inView, setInView] = useState(false);
  const [range, setRange] = useState('7D');

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const bars =
    range === '7D'
      ? ANALYTICS_BARS
      : [58, 72, 91, 64, 83, 49, 96, 77, 85, 69];

  return (
    <div ref={cardRef} className="relative">
      {/* Floating live status pill */}
      <div className="animate-sp-float absolute -right-3 -top-5 z-10 flex items-center gap-2.5 rounded-xl border border-emerald-200/80 bg-white/95 px-4 py-2.5 shadow-xl backdrop-blur dark:border-emerald-500/30 dark:bg-zinc-900/95">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
        <div className="leading-tight">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Status
          </div>
          <div className="text-xs font-semibold text-slate-900 dark:text-white">
            Systems Nominal
          </div>
        </div>
      </div>

      <div className="sp-card p-6 shadow-xl shadow-slate-200/60 dark:shadow-none sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Engagement Overview
          </h3>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-medium dark:border-zinc-800 dark:bg-zinc-950">
            {['7D', '30D'].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setRange(opt)}
                className={`rounded-md px-2.5 py-1 transition ${
                  range === opt
                    ? 'bg-brand text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        {/* Staggered Vertical Gradient Bars */}
        <div className="mt-8 flex h-56 items-end gap-2.5 sm:gap-3.5">
          {bars.map((height, idx) => (
            <div key={`${range}-${idx}`} className="flex h-full flex-1 items-end">
              <div
                className={`sp-bar-grow w-full rounded-t-lg bg-gradient-to-t from-brand to-indigo-400/90 shadow-sm transition-all duration-300 hover:from-brand-600 hover:to-violet-400 ${
                  inView ? 'sp-bar-grow-active' : ''
                }`}
                style={{
                  height: `${height}%`,
                  animationDelay: `${idx * 65}ms`,
                }}
              />
            </div>
          ))}
        </div>

        <div className="mt-7 grid grid-cols-3 gap-4 border-t border-slate-200/80 pt-5 text-center dark:border-zinc-800">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Delivered
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
              99.4%
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Retries
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
              0.5%
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Bounces
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-red-500">
              0.1%
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { user } = useAuth();
  const stageRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 6, ry: -10, gx: 50, gy: 50 });

  const handleMouseMove = (e) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 16,
      ry: (px - 0.5) * 18,
      gx: px * 100,
      gy: py * 100,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 6, ry: -10, gx: 50, gy: 50 });
  };

  return (
    <div className="relative min-h-screen overflow-x-clip bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Ambient Aurora Background */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="sp-grid-bg absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_78%)]" />
        <div className="animate-sp-pulse-glow absolute -top-32 left-1/4 h-[460px] w-[460px] rounded-full bg-brand/20 blur-[120px] dark:bg-brand/25" />
        <div className="animate-sp-pulse-glow absolute top-40 -right-24 h-[420px] w-[420px] rounded-full bg-violet-500/15 blur-[120px] dark:bg-indigo-500/20" />
        <div className="absolute bottom-0 left-1/2 h-[360px] w-[620px] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[130px] dark:bg-emerald-500/10" />
      </div>

      {/* Sticky Glass Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/75 backdrop-blur-xl dark:border-zinc-800/70 dark:bg-zinc-950/75">
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
          <Link to="/" className="shrink-0">
            <Logo />
          </Link>

          <nav className="hidden items-center gap-8 text-[15px] font-medium text-slate-600 dark:text-zinc-400 md:flex">
            <a href="#analytics" className="transition hover:text-slate-900 dark:hover:text-white">
              Analytics
            </a>
            <a href="#templates" className="transition hover:text-slate-900 dark:hover:text-white">
              Templates
            </a>
            <a href="#api" className="transition hover:text-slate-900 dark:hover:text-white">
              Developers
            </a>
            <a href="#features" className="transition hover:text-slate-900 dark:hover:text-white">
              Features
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            {user ? (
              <Link to="/" className="sp-btn-primary">
                Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="sp-btn-secondary px-4 py-2.5 text-sm">
                  Log in
                </Link>
                <Link to="/signup" className="sp-btn-primary px-5 py-2.5 text-sm">
                  Sign up
                  <ArrowRight className="hidden h-4 w-4 sm:inline" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section with Staggered Reveal + Interactive 3D Stage */}
      <section className="mx-auto max-w-[1440px] px-5 pb-20 pt-14 sm:px-8 lg:px-12 lg:pb-28 lg:pt-20">
        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <Reveal immediate direction="up" delay={40}>
              <div className="inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand-50/90 px-4 py-1.5 text-sm font-medium text-brand shadow-sm backdrop-blur dark:border-brand/35 dark:bg-brand/15 dark:text-indigo-300">
                <Sparkles className="h-4 w-4" />
                Universal SMTP + OAuth 2.0 · Zero lock-in
              </div>
            </Reveal>

            <Reveal immediate direction="up" delay={120}>
              <h1 className="mt-6 text-5xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-6xl lg:text-[4.25rem] xl:text-[4.75rem] lg:leading-[1.06]">
                Pair any email.{' '}
                <span className="bg-gradient-to-r from-brand via-violet-500 to-emerald-400 bg-clip-text text-transparent">
                  Send from anywhere.
                </span>
              </h1>
            </Reveal>

            <Reveal immediate direction="up" delay={210}>
              <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-600 dark:text-zinc-400 sm:text-xl">
                Turn Gmail, Outlook, Zoho, Yahoo, iCloud, Fastmail, or any custom SMTP server into one unified, developer-first email API. Connect once, generate scoped keys, and ship transactional emails in minutes.
              </p>
            </Reveal>

            <Reveal immediate direction="up" delay={290}>
              <div className="mt-9 flex flex-wrap items-center gap-4">
                <Link
                  to="/signup"
                  className="sp-btn-primary px-7 py-3.5 text-base font-semibold shadow-lg shadow-brand/30 hover:shadow-xl hover:shadow-brand/35"
                >
                  Start sending free
                  <ArrowRight className="h-5 w-5" />
                </Link>
                <Link to="/login" className="sp-btn-secondary px-7 py-3.5 text-base font-semibold">
                  Log in
                </Link>
              </div>
            </Reveal>

            <Reveal immediate direction="up" delay={360}>
              <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-2.5 text-sm text-slate-500 dark:text-zinc-400">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  No credit card required
                </span>
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-brand" />
                  AES-256-GCM encrypted
                </span>
                <span className="inline-flex items-center gap-2">
                  <Zap className="h-4 w-4 text-amber-500" />
                  Async BullMQ queue
                </span>
              </div>
            </Reveal>
          </div>

          {/* Right Interactive 3D Stage */}
          <Reveal immediate direction="right" distance={28} delay={200} className="lg:col-span-6">
            <div
              ref={stageRef}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              className="sp-perspective relative mx-auto flex h-[470px] w-full max-w-[660px] items-center justify-center lg:h-[540px]"
            >
              <div
                className="pointer-events-none absolute inset-0 rounded-3xl opacity-70 transition-opacity duration-300"
                style={{
                  background: `radial-gradient(420px circle at ${tilt.gx}% ${tilt.gy}%, rgba(91,77,245,0.22), transparent 65%)`,
                }}
              />

              <div
                className="sp-preserve-3d relative flex h-full w-full items-center justify-center transition-transform duration-200 ease-out"
                style={{
                  transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                }}
              >
                <div className="animate-sp-orbit sp-preserve-3d pointer-events-none absolute h-[380px] w-[380px] rounded-full border border-dashed border-brand/35 sm:h-[450px] sm:w-[450px]">
                  <div className="absolute -top-2.5 left-1/2 h-5 w-5 -translate-x-1/2 rounded-full bg-brand shadow-[0_0_24px_rgba(91,77,245,0.9)]" />
                  <div className="absolute bottom-6 right-2 h-4 w-4 rounded-full bg-emerald-400 shadow-[0_0_18px_rgba(16,185,129,0.9)]" />
                </div>

                <div className="animate-sp-orbit-rev sp-preserve-3d pointer-events-none absolute h-[290px] w-[290px] rounded-full border border-violet-500/25 sm:h-[340px] sm:w-[340px]">
                  <div className="absolute -bottom-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full bg-violet-400 shadow-[0_0_20px_rgba(139,92,246,0.9)]" />
                </div>

                <div
                  className="animate-sp-float-slow relative w-[92%] max-w-[490px] rounded-2xl border border-white/60 bg-white/85 p-6 shadow-[0_30px_80px_-20px_rgba(91,77,245,0.35)] backdrop-blur-2xl dark:border-zinc-700/70 dark:bg-zinc-900/90 dark:shadow-[0_30px_90px_-15px_rgba(91,77,245,0.45)]"
                  style={{ transform: 'translateZ(35px)' }}
                >
                  <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5 dark:border-zinc-800">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full bg-red-400" />
                      <span className="h-3 w-3 rounded-full bg-amber-400" />
                      <span className="h-3 w-3 rounded-full bg-emerald-400" />
                    </div>
                    <span className="font-mono text-xs font-medium text-slate-500 dark:text-zinc-400">
                      POST /v1/emails
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                      202
                    </span>
                  </div>

                  <pre className="mt-4 overflow-hidden font-mono text-[13px] leading-relaxed text-slate-700 dark:text-zinc-300">
                    <code>
                      <span className="text-slate-400">{'{'}</span>
                      {'\n  '}
                      <span className="text-brand">&quot;to&quot;</span>: [<span className="text-emerald-600 dark:text-emerald-400">&quot;alex@acme.dev&quot;</span>],
                      {'\n  '}
                      <span className="text-brand">&quot;subject&quot;</span>: <span className="text-emerald-600 dark:text-emerald-400">&quot;Your OTP: 482910&quot;</span>,
                      {'\n  '}
                      <span className="text-brand">&quot;template&quot;</span>: <span className="text-emerald-600 dark:text-emerald-400">&quot;login-code&quot;</span>,
                      {'\n  '}
                      <span className="text-brand">&quot;provider&quot;</span>: <span className="text-amber-600 dark:text-amber-400">&quot;auto (gmail_oauth)&quot;</span>
                      {'\n'}
                      <span className="text-slate-400">{'}'}</span>
                    </code>
                  </pre>

                  <div className="mt-5 flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/90 px-4 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/80">
                    <span className="font-mono text-slate-500 dark:text-zinc-400">id: sp_msg_9f3a...</span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      Queued in 18ms
                    </span>
                  </div>
                </div>

                <div
                  className="animate-sp-float absolute left-0 top-6 flex items-center gap-3 rounded-xl border border-emerald-200/80 bg-white/90 px-4 py-3 shadow-xl backdrop-blur-xl dark:border-emerald-500/30 dark:bg-zinc-900/90 sm:-left-2"
                  style={{ '--z': '75px', transform: 'translateZ(75px)' }}
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-500">
                    <Activity className="h-4 w-4" />
                  </div>
                  <div className="leading-tight">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Delivered · 184ms
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                      smtp.gmail.com:465
                    </div>
                  </div>
                </div>

                <div
                  className="animate-sp-float-delayed absolute right-0 top-12 hidden items-center gap-2 rounded-xl border border-brand/25 bg-white/90 px-3.5 py-2.5 shadow-xl backdrop-blur-xl dark:border-brand/40 dark:bg-zinc-900/90 sm:flex sm:-right-2"
                  style={{ '--z': '90px', transform: 'translateZ(90px)' }}
                >
                  <Lock className="h-4 w-4 text-brand" />
                  <span className="font-mono text-xs font-semibold text-slate-800 dark:text-zinc-200">
                    AES-256-GCM
                  </span>
                </div>

                <div
                  className="animate-sp-float-delayed absolute bottom-6 right-0 flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white/90 px-4 py-3 shadow-xl backdrop-blur-xl dark:border-zinc-700/80 dark:bg-zinc-900/90 sm:-right-2"
                  style={{ '--z': '65px', transform: 'translateZ(65px)' }}
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand/15 text-brand">
                    <Webhook className="h-4 w-4" />
                  </div>
                  <div className="leading-tight">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      email.sent ✓
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                      HMAC-SHA256 verified
                    </div>
                  </div>
                </div>

                <div
                  className="animate-sp-float absolute bottom-10 left-0 hidden items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white/90 px-3.5 py-2.5 shadow-xl backdrop-blur-xl dark:border-zinc-700/80 dark:bg-zinc-900/90 sm:flex sm:-left-2"
                  style={{ '--z': '80px', transform: 'translateZ(80px)' }}
                >
                  <span className="flex -space-x-1.5">
                    <span className="h-5 w-5 rounded-full border-2 border-white bg-brand dark:border-zinc-900" />
                    <span className="h-5 w-5 rounded-full border-2 border-white bg-emerald-500 dark:border-zinc-900" />
                    <span className="h-5 w-5 rounded-full border-2 border-white bg-amber-500 dark:border-zinc-900" />
                  </span>
                  <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                    Any SMTP & OAuth
                  </span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Infinite Provider Marquee */}
      <section
        id="providers"
        className="overflow-hidden border-y border-slate-200/80 bg-white/50 py-7 backdrop-blur dark:border-zinc-800/80 dark:bg-zinc-900/30"
      >
        <div className="mb-4 text-center text-xs font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-zinc-500">
          Works with every email provider on Earth
        </div>
        <div className="relative flex overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
          <div className="animate-sp-marquee flex shrink-0 items-center gap-8 pr-8">
            {[...PROVIDERS, ...PROVIDERS].map((name, idx) => (
              <span
                key={`${name}-${idx}`}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-slate-200 bg-white px-5 py-2 text-sm font-medium text-slate-700 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-brand" />
                {name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Real-Time Analytics Section (Scroll-Triggered Bar Grow) */}
      <section id="analytics" className="mx-auto max-w-[1440px] px-5 py-24 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <Reveal direction="left" distance={24} className="lg:col-span-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-brand dark:bg-brand/15 dark:text-indigo-300">
              Real-Time Insights
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl lg:leading-[1.12]">
              Monitor every email with surgical precision.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-zinc-400 sm:text-lg">
              Gain deep visibility into your email infrastructure. Track delivery latency, retry queues, and failure diagnostics across every paired mailbox in real time.
            </p>
            <div className="mt-8 grid grid-cols-2 gap-6">
              <div>
                <div className="font-mono text-3xl font-bold text-slate-900 dark:text-white">
                  99.9%
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Queue Reliability</div>
              </div>
              <div>
                <div className="font-mono text-3xl font-bold text-slate-900 dark:text-white">
                  &lt; 50ms
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-zinc-400">API Enqueue Latency</div>
              </div>
            </div>
          </Reveal>

          <Reveal direction="right" distance={24} delay={120} className="lg:col-span-7">
            <AnimatedAnalyticsCard />
          </Reveal>
        </div>
      </section>

      {/* Templates Showcase (Staggered Cascade Cards) */}
      <section
        id="templates"
        className="border-y border-slate-200/70 bg-white/50 py-24 dark:border-zinc-800/70 dark:bg-zinc-900/25"
      >
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <Reveal direction="up">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                  Beautifully crafted templates
                </h2>
                <p className="mt-2.5 text-base text-slate-600 dark:text-zinc-400">
                  Author reusable HTML templates with <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-800">{`{{variables}}`}</code> and live previews.
                </p>
              </div>
              <Link
                to="/signup"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
              >
                Explore templates
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Reveal>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {TEMPLATE_PREVIEWS.map((tpl, idx) => {
              const Icon = tpl.icon;
              return (
                <Reveal key={tpl.title} direction="up" distance={24} delay={idx * 90}>
                  <div className="sp-tilt-card sp-card group flex h-full flex-col justify-between p-5 hover:border-brand/40 hover:shadow-xl hover:shadow-brand/10">
                    {/* Wireframe email card preview */}
                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-950/70">
                      <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${tpl.badgeBg}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="mt-4 h-2.5 w-3/4 rounded-full bg-slate-200 dark:bg-zinc-800" />
                      <div className="mt-2 h-2 w-full rounded-full bg-slate-200/70 dark:bg-zinc-800/70" />
                      <div className="mt-1.5 h-2 w-2/3 rounded-full bg-slate-200/70 dark:bg-zinc-800/70" />
                      <div className={`mt-5 h-7 w-24 rounded-md ${tpl.btnBg} opacity-90 transition group-hover:opacity-100`} />
                    </div>
                    <div className="mt-4">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {tpl.title}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        Responsive · HTML
                      </div>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works (3D Tilt Steps) */}
      <section id="how-it-works" className="mx-auto max-w-[1440px] px-5 py-24 sm:px-8 lg:px-12">
        <Reveal direction="up">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl">
              From zero to sending in{' '}
              <span className="text-brand">three steps</span>
            </h2>
            <p className="mt-4 text-base text-slate-600 dark:text-zinc-400 sm:text-lg">
              Engineered with multi-tenant isolation, BullMQ retries, and universal SMTP support.
            </p>
          </div>
        </Reveal>

        <div className="mt-14 grid grid-cols-1 gap-7 md:grid-cols-3">
          {STEPS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <Reveal key={item.step} direction="up" delay={idx * 100}>
                <div className="sp-tilt-card sp-card group relative h-full overflow-hidden p-8 hover:border-brand/50 hover:shadow-2xl hover:shadow-brand/10">
                  <div className="flex items-center justify-between">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${item.accent}`}
                    >
                      <Icon className="h-6 w-6" />
                    </div>
                    <span className="font-mono text-sm font-bold text-slate-300 transition group-hover:text-brand dark:text-zinc-700">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-6 text-lg font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-[15px] leading-relaxed text-slate-600 dark:text-zinc-400">
                    {item.desc}
                  </p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* REST API Code Showcase */}
      <section id="api" className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <Reveal direction="left" distance={24} className="lg:col-span-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3.5 py-1.5 font-mono text-xs font-medium text-brand dark:bg-brand/15 dark:text-indigo-300">
              POST /v1/emails
            </span>
            <h2 className="mt-5 text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl lg:leading-[1.12]">
              One clean API for every stack.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-zinc-400 sm:text-lg">
              Drop the same endpoint into your Next.js app, Node backend, Python script, Flutter app, or Swift iOS client. Pass an <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-sm dark:bg-zinc-800">Idempotency-Key</code> and never double-send.
            </p>
            <ul className="mt-7 space-y-3 text-[15px] text-slate-600 dark:text-zinc-300">
              {[
                'Supports HTML, Markdown → HTML, and saved templates',
                'Base64 attachments validated up to 10 MB total',
                'Scoped mailbox routing via optional mailbox_id',
                'Instant 202 Accepted queued delivery response',
              ].map((line) => (
                <li key={line} className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal direction="right" distance={24} delay={120} className="sp-perspective lg:col-span-7">
            <div className="sp-tilt-card overflow-hidden rounded-2xl shadow-2xl shadow-brand/15">
              <CodeSnippetTabs
                to="user@example.com"
                subject="Welcome to SendPair"
                html="<h1>Hello!</h1><p>Sent from your own paired mailbox.</p>"
              />
            </div>
          </Reveal>
        </div>
      </section>

      {/* Feature Bento Grid (Staggered Ripple Reveal) */}
      <section id="features" className="mx-auto max-w-[1440px] px-5 py-24 sm:px-8 lg:px-12">
        <Reveal direction="up">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl">
              Everything you need to scale
            </h2>
            <p className="mt-4 text-base text-slate-600 dark:text-zinc-400 sm:text-lg">
              Production-grade email infrastructure without paying per-seat SaaS markups.
            </p>
          </div>
        </Reveal>

        <div className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, idx) => {
            const Icon = f.icon;
            return (
              <Reveal key={f.title} direction="up" delay={(idx % 3) * 80 + Math.floor(idx / 3) * 90}>
                <div className="sp-tilt-card sp-card h-full p-7 hover:border-brand/40 hover:shadow-xl hover:shadow-brand/10">
                  <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand dark:bg-brand/20 dark:text-indigo-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">{f.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
                    {f.desc}
                  </p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* Final CTA Banner */}
      <section className="mx-auto max-w-[1440px] px-5 pb-24 sm:px-8 lg:px-12">
        <Reveal direction="up" distance={28}>
          <div className="sp-perspective">
            <div className="sp-tilt-card relative overflow-hidden rounded-3xl border border-brand/30 bg-gradient-to-br from-brand via-indigo-600 to-violet-700 p-12 text-center text-white shadow-2xl shadow-brand/30 sm:p-20">
              <div className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-white/15 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-20 -left-16 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl" />

              <h2 className="relative text-3xl font-bold tracking-tight sm:text-5xl">
                Ready to pair your first inbox?
              </h2>
              <p className="relative mx-auto mt-4 max-w-2xl text-base text-indigo-100 sm:text-lg">
                Create your SendPair workspace in seconds. Connect any email provider and send your first API email today.
              </p>
              <div className="relative mt-9 flex flex-wrap items-center justify-center gap-4">
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 text-base font-semibold text-brand shadow-lg transition hover:bg-indigo-50"
                >
                  Create free account
                  <ArrowRight className="h-5 w-5" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-7 py-3.5 text-base font-semibold text-white backdrop-blur transition hover:bg-white/20"
                >
                  Log in
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white/60 py-10 dark:border-zinc-800/80 dark:bg-zinc-950/60">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-4 px-5 sm:flex-row sm:px-8 lg:px-12">
          <Logo showTagline />
          <div className="flex flex-wrap items-center gap-7 text-sm text-slate-500 dark:text-zinc-400">
            <a href="#analytics" className="hover:text-slate-900 dark:hover:text-white">
              Analytics
            </a>
            <a href="#templates" className="hover:text-slate-900 dark:hover:text-white">
              Templates
            </a>
            <a href="#api" className="hover:text-slate-900 dark:hover:text-white">
              API
            </a>
            <Link to="/privacy" className="hover:text-slate-900 dark:hover:text-white">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-slate-900 dark:hover:text-white">
              Terms
            </Link>
            <Link to="/login" className="hover:text-slate-900 dark:hover:text-white">
              Log in
            </Link>
            <Link to="/signup" className="font-medium text-brand hover:underline">
              Sign up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
