import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, KeyRound, Radio, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../lib/api';
import { Btn, Notice, Panel, inputCls } from '../components/ui';

const DEMO = [
  ['Commuter', 'user@railgate.in', 'User@123', 'Watch crossings, submit & verify live gate reports'],
  ['Gate operator', 'operator@railgate.in', 'Operator@123', 'Manual gate controls, train delays & analytics'],
  ['Admin', 'admin@railgate.in', 'Admin@123', 'Manage crossings, schedules, users & CSV exports'],
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function doLogin(email, password) {
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  function submit(e) {
    e.preventDefault();
    doLogin(form.email, form.password);
  }

  return (
    <div className="mx-auto grid max-w-4xl items-start gap-8 py-4 md:grid-cols-[1fr_420px]">
      {/* Brand brief */}
      <div className="hidden space-y-6 pt-4 md:block">
        <div>
          <p className="font-mono-num text-[11px] font-semibold uppercase tracking-widest text-steel">
            RailGate network access
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-ink">
            Sign in for live alerts and commuter verification.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-steel">
            Track your daily crossings, verify live gate conditions on the ground, or step into the operator and admin
            consoles.
          </p>
        </div>

        <ul className="space-y-3 text-sm">
          {[
            [Sparkles, 'Predictive Closure Engine', 'Estimates gate shut and reopen times from delays and peak-hour history.'],
            [Radio, 'Real-time STOMP WebSockets', 'Gate changes, reports, and personal alerts push straight to your screen.'],
            [ShieldCheck, 'Crowdsourced Consensus', 'Commuters verify or dispute stale statuses so everyone gets accurate warning.'],
          ].map(([Icon, title, desc]) => (
            <li key={title} className="flex items-start gap-3 rounded-xl border border-line bg-surface p-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-navy text-white">
                <Icon className="h-4 w-4" />
              </div>
              <div>
                <p className="font-semibold text-ink">{title}</p>
                <p className="mt-0.5 text-xs text-steel">{desc}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Form + demo switcher */}
      <div className="space-y-4">
        <Panel title="Log in to RailGate">
          <form onSubmit={submit} className="space-y-3.5">
            {error && <Notice>{error}</Notice>}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink" htmlFor="email">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                placeholder="you@example.com"
                className={inputCls}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink" htmlFor="password">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPw ? 'text' : 'password'}
                  required
                  className={`${inputCls} pr-10`}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <Btn type="submit" disabled={busy} className="w-full">
              {busy ? 'Signing in...' : 'Log in'}
              <ArrowRight className="h-4 w-4" />
            </Btn>
          </form>
          <p className="mt-4 text-center text-xs text-steel">
            New to RailGate?{' '}
            <Link to="/register" className="font-semibold text-navy hover:underline">
              Create a commuter account
            </Link>
          </p>
        </Panel>

        <Panel title="Demo accounts" subtitle="Seeded automatically on startup — click to fill credentials">
          <ul className="space-y-2 text-sm">
            {DEMO.map(([role, email, pw, desc]) => (
              <li key={email}>
                <button
                  type="button"
                  className="group flex w-full items-start justify-between gap-3 rounded-xl border border-line bg-subtle/30 px-3.5 py-2.5 text-left transition-colors hover:border-navy hover:bg-white"
                  onClick={() => setForm({ email, password: pw })}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <KeyRound className="h-3.5 w-3.5 text-navy" />
                      <span className="font-semibold text-ink">{role}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-steel">{desc}</p>
                    <p className="font-mono-num mt-1 text-[11px] text-muted">
                      {email} · {pw}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md bg-white px-2 py-1 text-[11px] font-semibold text-navy shadow-2xs group-hover:bg-navy group-hover:text-white">
                    Fill
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
