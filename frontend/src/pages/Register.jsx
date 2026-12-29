import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../lib/api';
import { Btn, Notice, Panel, inputCls } from '../components/ui';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await register(form.name, form.email, form.password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <div className="mb-5 text-center">
        <p className="font-mono-num text-[11px] font-semibold uppercase tracking-widest text-steel">
          Join RailGate
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">Create commuter account</h1>
        <p className="mt-1 text-sm text-steel">Subscribe to level crossings and report live gate conditions.</p>
      </div>

      <Panel>
        <form onSubmit={submit} className="space-y-3.5">
          {error && <Notice>{error}</Notice>}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink" htmlFor="name">
              Full name
            </label>
            <input
              id="name"
              required
              placeholder="Aarav Sharma"
              className={inputCls}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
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
              Password (6+ characters)
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPw ? 'text' : 'password'}
                minLength={6}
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
            {busy ? 'Creating account...' : 'Create account'}
            <ArrowRight className="h-4 w-4" />
          </Btn>
        </form>
        <p className="mt-4 text-center text-xs text-steel">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-navy hover:underline">
            Log in
          </Link>
        </p>
      </Panel>
    </div>
  );
}
