import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Bell, CheckCheck, MapPin, Star, Trash2 } from 'lucide-react';
import api, { errMsg } from '../lib/api';
import { subscribe } from '../lib/ws';
import { useAuth } from '../context/AuthContext';
import { Btn, Empty, Notice, Panel, Spinner, StatusBadge } from '../components/ui';
import { fmtDateTime } from '../lib/format';

export default function MyCrossings() {
  const { user } = useAuth();
  const [subs, setSubs] = useState(null);
  const [notes, setNotes] = useState([]);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [s, n] = await Promise.all([api.get('/users/me/subscriptions'), api.get('/users/me/notifications')]);
      setSubs(s.data);
      setNotes(n.data);
    } catch (e) {
      setError(errMsg(e));
    }
  }, []);

  useEffect(() => {
    load();
    const offAlerts = subscribe(`/topic/alerts/${user.id}`, () => load());
    const offGates = subscribe('/topic/crossings/all', (ev) =>
      setSubs((prev) =>
        prev &&
        prev.map((s) =>
          s.crossing.id === ev.crossingId ? { ...s, crossing: { ...s.crossing, status: ev.status } } : s
        )
      )
    );
    return () => {
      offAlerts();
      offGates();
    };
  }, [load, user.id]);

  async function changeMins(id, mins) {
    await api.put(`/users/me/subscriptions/${id}`, { alertBeforeMins: Number(mins) });
    load();
  }

  async function remove(id) {
    await api.delete(`/users/me/subscriptions/${id}`);
    load();
  }

  async function readAll() {
    await api.patch('/users/me/notifications/read-all');
    window.dispatchEvent(new Event('rg:notifications'));
    load();
  }

  if (!subs) return error ? <Notice>{error}</Notice> : <Spinner label="Loading your watched crossings..." />;

  const unread = notes.filter((n) => !n.seen).length;
  const displayedNotes = onlyUnread ? notes.filter((n) => !n.seen) : notes;

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono-num text-[11px] font-semibold uppercase tracking-widest text-steel">
          Personal watchlist
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          My crossings &amp; alerts
        </h1>
        <p className="mt-1 text-sm text-steel">
          Subscribed crossings stream live status updates and trigger pre-closure warnings before trains arrive.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title={`Watched crossings (${subs.length})`}
          subtitle="Adjust how early you want to be alerted before closure"
          action={
            <Link to="/" className="text-xs font-semibold text-navy hover:underline">
              Browse all &rarr;
            </Link>
          }
        >
          {subs.length === 0 ? (
            <Empty
              icon={Star}
              title="No watched crossings yet"
              action={
                <Link
                  to="/"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-soft"
                >
                  Explore live board
                </Link>
              }
            >
              Open any crossing from the live board to watch it and receive pre-closure notifications.
            </Empty>
          ) : (
            <ul className="divide-y divide-line">
              {subs.map((s) => (
                <li key={s.id} className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num rounded bg-subtle px-1.5 py-0.5 text-[10px] font-semibold text-navy">
                        {s.crossing.code}
                      </span>
                      <Link
                        to={`/crossings/${s.crossing.id}`}
                        className="inline-flex items-center gap-1 truncate font-display text-base font-semibold text-ink hover:text-navy"
                      >
                        {s.crossing.name}
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted" />
                      </Link>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                      <StatusBadge status={s.crossing.status} pill />
                      <span className="inline-flex items-center gap-1 text-xs text-steel">
                        <MapPin className="h-3 w-3 text-muted" />
                        {s.crossing.city}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="inline-flex rounded-lg border border-line bg-subtle/40 p-0.5" role="group" aria-label="Alert lead time">
                      {[5, 10, 15, 30].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => changeMins(s.crossing.id, m)}
                          className={`font-mono-num rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                            s.alertBeforeMins === m ? 'bg-navy text-white' : 'text-steel hover:text-ink'
                          }`}
                        >
                          {m}m
                        </button>
                      ))}
                    </div>
                    <Btn
                      tone="ghost"
                      size="xs"
                      onClick={() => remove(s.crossing.id)}
                      aria-label={`Stop watching ${s.crossing.name}`}
                      title="Remove subscription"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-stop" />
                    </Btn>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title={`Alert inbox${unread ? ` (${unread} new)` : ''}`}
          subtitle="Pre-closure alerts and train delay notices"
          action={
            <div className="flex items-center gap-2">
              {notes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOnlyUnread((v) => !v)}
                  className="rounded-lg border border-line bg-subtle/50 px-2.5 py-1 text-xs font-medium text-ink hover:bg-subtle"
                >
                  {onlyUnread ? 'Show all' : 'Unread only'}
                </button>
              )}
              {unread > 0 && (
                <Btn tone="ghost" size="xs" onClick={readAll}>
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </Btn>
              )}
            </div>
          }
        >
          {displayedNotes.length === 0 ? (
            <Empty icon={Bell} title={onlyUnread ? 'All caught up' : 'No alerts yet'}>
              {onlyUnread
                ? 'You have no unread alerts.'
                : 'Alerts appear automatically here and over WebSocket when a watched gate is about to shut.'}
            </Empty>
          ) : (
            <ul className="divide-y divide-line">
              {displayedNotes.map((n) => (
                <li key={n.id} className={`flex items-start gap-3 py-3.5 first:pt-0 last:pb-0 ${n.seen ? 'text-steel' : ''}`}>
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.seen ? 'bg-line-strong' : 'bg-wait'}`} />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className={n.seen ? '' : 'font-medium text-ink'}>{n.message}</p>
                    <div className="mt-1 flex items-center gap-3 text-xs text-muted">
                      <span className="font-mono-num">{fmtDateTime(n.createdAt)}</span>
                      {n.crossingId && (
                        <Link to={`/crossings/${n.crossingId}`} className="font-medium text-navy hover:underline">
                          View crossing &rarr;
                        </Link>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
