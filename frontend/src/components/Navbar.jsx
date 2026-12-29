import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, LogOut, Map, Menu, Route, Shield, Sliders, Star, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { onWsStatus, subscribe } from '../lib/ws';
import { fmtDateTime } from '../lib/format';
import { LiveIndicator } from './ui';

const navCls = ({ isActive }) =>
  `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
    isActive ? 'bg-white/15 text-white' : 'text-white/75 hover:bg-white/8 hover:text-white'
  }`;

export default function Navbar() {
  const { user, logout, isStaff } = useAuth();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);
  const [notes, setNotes] = useState([]);
  const [bellOpen, setBellOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [toast, setToast] = useState(null);
  const bellRef = useRef(null);

  const refresh = useCallback(() => {
    if (!user) {
      setUnread(0);
      setNotes([]);
      return;
    }
    api.get('/users/me/notifications/unread-count').then((r) => setUnread(r.data)).catch(() => {});
    api.get('/users/me/notifications').then((r) => setNotes(r.data.slice(0, 6))).catch(() => {});
  }, [user]);

  useEffect(() => onWsStatus(setWsConnected), []);

  useEffect(() => {
    refresh();
    if (!user) return undefined;
    const t = setInterval(refresh, 30000);
    const off = subscribe(`/topic/alerts/${user.id}`, (ev) => {
      setUnread((n) => n + 1);
      setToast(ev);
      refresh();
    });
    window.addEventListener('rg:notifications', refresh);
    return () => {
      clearInterval(t);
      off();
      window.removeEventListener('rg:notifications', refresh);
    };
  }, [user, refresh]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  async function markAllRead() {
    await api.patch('/users/me/notifications/read-all');
    setUnread(0);
    setNotes((prev) => prev.map((n) => ({ ...n, seen: true })));
    window.dispatchEvent(new Event('rg:notifications'));
  }

  return (
    <header className="sticky top-0 z-[1000] border-b border-white/10 bg-navy text-white shadow-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-white">
            <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect width="32" height="32" rx="8" fill="#1b3049" />
              <rect x="11" y="5" width="10" height="22" rx="5" fill="#0d1b2a" stroke="#334b68" strokeWidth="1.2" />
              <circle cx="16" cy="11" r="2.7" fill="#dc2626" />
              <circle cx="16" cy="21" r="2.7" fill="#0f9d58" />
            </svg>
            <span>RailGate</span>
          </Link>
          <LiveIndicator connected={wsConnected} />
        </div>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex">
          <NavLink to="/" end className={navCls}>
            <Map className="h-4 w-4" />
            Live board
          </NavLink>
          <NavLink to="/route" className={navCls}>
            <Route className="h-4 w-4" />
            Route planner
          </NavLink>
          {user && (
            <NavLink to="/my" className={navCls}>
              <Star className="h-4 w-4" />
              My crossings
            </NavLink>
          )}
          {isStaff && (
            <NavLink to="/operator" className={navCls}>
              <Sliders className="h-4 w-4" />
              Operator
            </NavLink>
          )}
          {user?.role === 'ADMIN' && (
            <NavLink to="/admin" className={navCls}>
              <Shield className="h-4 w-4" />
              Admin
            </NavLink>
          )}
        </nav>

        {/* Right side controls */}
        <div className="flex items-center gap-2 text-sm">
          {user ? (
            <>
              <div className="relative" ref={bellRef}>
                <button
                  type="button"
                  onClick={() => setBellOpen((v) => !v)}
                  className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/85 transition-colors hover:bg-white/15 hover:text-white"
                  aria-label={`Alerts (${unread} unread)`}
                >
                  <Bell className="h-4 w-4" />
                  {unread > 0 && (
                    <span className="font-mono-num absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-wait px-1 text-[10px] font-bold text-white">
                      {unread > 9 ? '9+' : unread}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-line bg-white text-ink shadow-xl">
                    <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                      <span className="font-display text-sm font-semibold">Recent alerts</span>
                      {unread > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="inline-flex items-center gap-1 text-xs font-medium text-navy hover:underline"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark read
                        </button>
                      )}
                    </div>
                    {notes.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-steel">
                        No alerts yet. Watch a crossing to receive closure warnings.
                      </p>
                    ) : (
                      <ul className="max-h-72 divide-y divide-line overflow-y-auto">
                        {notes.map((n) => (
                          <li key={n.id} className={`px-4 py-2.5 text-xs ${n.seen ? 'text-steel' : 'bg-amber-50/40'}`}>
                            <Link
                              to={n.crossingId ? `/crossings/${n.crossingId}` : '/my'}
                              onClick={() => setBellOpen(false)}
                              className="block hover:text-navy"
                            >
                              <p className={n.seen ? '' : 'font-semibold text-ink'}>{n.message}</p>
                              <p className="mt-0.5 font-mono-num text-[11px] text-muted">{fmtDateTime(n.createdAt)}</p>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                    <Link
                      to="/my"
                      onClick={() => setBellOpen(false)}
                      className="block border-t border-line bg-subtle/50 px-4 py-2 text-center text-xs font-semibold text-navy hover:bg-subtle"
                    >
                      Manage watched crossings &rarr;
                    </Link>
                  </div>
                )}
              </div>

              <div className="hidden items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 sm:flex">
                <span className="text-xs font-medium text-white">{user.name}</span>
                <span className="rounded bg-white/15 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold uppercase text-white/90">
                  {user.role}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/20 px-3 text-xs font-medium text-white/90 transition-colors hover:bg-white/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Log out</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-white/85 transition-colors hover:bg-white/10 hover:text-white"
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-white px-3.5 py-1.5 text-sm font-semibold text-navy shadow-xs transition-colors hover:bg-paper"
              >
                Sign up
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-white md:hidden"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <nav className="flex flex-col gap-1 border-t border-white/10 px-4 py-3 md:hidden">
          <NavLink to="/" end className={navCls} onClick={() => setMobileOpen(false)}>
            <Map className="h-4 w-4" />
            Live board
          </NavLink>
          <NavLink to="/route" className={navCls} onClick={() => setMobileOpen(false)}>
            <Route className="h-4 w-4" />
            Route planner
          </NavLink>
          {user && (
            <NavLink to="/my" className={navCls} onClick={() => setMobileOpen(false)}>
              <Star className="h-4 w-4" />
              My crossings
            </NavLink>
          )}
          {isStaff && (
            <NavLink to="/operator" className={navCls} onClick={() => setMobileOpen(false)}>
              <Sliders className="h-4 w-4" />
              Operator
            </NavLink>
          )}
          {user?.role === 'ADMIN' && (
            <NavLink to="/admin" className={navCls} onClick={() => setMobileOpen(false)}>
              <Shield className="h-4 w-4" />
              Admin
            </NavLink>
          )}
        </nav>
      )}

      {/* Real-time STOMP alert toast */}
      {toast && (
        <div
          role="status"
          className="fixed right-4 top-16 z-[2000] flex max-w-sm items-start gap-3 rounded-xl border border-amber-300 bg-white px-4 py-3 text-sm text-ink shadow-xl"
        >
          <span className="mt-1 inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-wait" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink">{toast.crossingName || 'Crossing alert'}</p>
            <p className="mt-0.5 text-xs text-steel">{toast.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-muted hover:text-ink"
            aria-label="Dismiss alert"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </header>
  );
}
