import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellOff,
  Check,
  Clock,
  MapPin,
  MessageSquareWarning,
  ShieldCheck,
  Sliders,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  TrainFront,
  Users,
} from 'lucide-react';
import api, { errMsg } from '../lib/api';
import { subscribe } from '../lib/ws';
import { useAuth } from '../context/AuthContext';
import Countdown from '../components/Countdown';
import { Btn, Confidence, Empty, Notice, Panel, SourceTag, Spinner, StatusBadge, inputCls } from '../components/ui';
import { STATUS, fmtTime, timeAgo } from '../lib/format';

const STATUS_KEYS = ['OPEN', 'CLOSING_SOON', 'CLOSED', 'MAINTENANCE'];

export default function CrossingDetail() {
  const { id } = useParams();
  const { user, isStaff } = useAuth();
  const [data, setData] = useState(null);
  const [reports, setReports] = useState([]);
  const [err, setErr] = useState('');
  const [sub, setSub] = useState(null);
  const [alertMins, setAlertMins] = useState(10);
  const [msg, setMsg] = useState(null);
  const [form, setForm] = useState({ status: 'CLOSED', reason: '' });
  const [showAllTrains, setShowAllTrains] = useState(false);

  const load = useCallback(async () => {
    try {
      const [d, r] = await Promise.all([api.get(`/crossings/${id}`), api.get(`/crossings/${id}/reports`)]);
      setData(d.data);
      setReports(r.data);
      setErr('');
    } catch (e) {
      setErr(errMsg(e));
    }
  }, [id]);

  // Real-time STOMP subscription: gate updates, reports, or votes trigger immediate refresh.
  useEffect(() => {
    load();
    const off = subscribe(`/topic/crossing/${id}`, () => load());
    const t = setInterval(load, 30000);
    return () => {
      off();
      clearInterval(t);
    };
  }, [id, load]);

  useEffect(() => {
    if (!user) {
      setSub(null);
      return;
    }
    api
      .get('/users/me/subscriptions')
      .then((r) => {
        const s = r.data.find((x) => String(x.crossing.id) === String(id));
        setSub(s || null);
        if (s) setAlertMins(s.alertBeforeMins);
      })
      .catch(() => {});
  }, [id, user]);

  const upcoming = useMemo(
    () => (data ? data.schedules.filter((s) => s.status === 'UPCOMING' || s.status === 'ACTIVE') : []),
    [data]
  );

  const next = useMemo(() => {
    const active = upcoming.find((s) => s.status === 'ACTIVE');
    if (active) return { kind: 'open', s: active };
    const up = upcoming.find((s) => s.status === 'UPCOMING');
    return up ? { kind: 'close', s: up } : null;
  }, [upcoming]);

  async function act(fn, okText) {
    setMsg(null);
    try {
      await fn();
      setMsg({ tone: 'ok', text: okText });
      load();
    } catch (e) {
      setMsg({ tone: 'error', text: errMsg(e) });
    }
  }

  const watch = () =>
    act(async () => {
      await api.put(`/users/me/subscriptions/${id}`, { alertBeforeMins: Number(alertMins) });
      const r = await api.get('/users/me/subscriptions');
      setSub(r.data.find((x) => String(x.crossing.id) === String(id)) || null);
    }, `Alert active: you will be notified ${alertMins} min before each estimated closure.`);

  const unwatch = () =>
    act(async () => {
      await api.delete(`/users/me/subscriptions/${id}`);
      setSub(null);
    }, 'Stopped watching this crossing.');

  const sendReport = () =>
    act(
      () =>
        api
          .post('/reports', { crossingId: Number(id), reportedStatus: form.status, reason: form.reason })
          .then(() => setForm({ ...form, reason: '' })),
      form.status === data.crossing.status
        ? 'Thank you — your status confirmation was recorded.'
        : 'Report submitted. Nearby commuters can now verify or dispute it.'
    );

  const vote = (r, agree) =>
    act(
      () => api.post(`/reports/${r.id}/vote`, { agree }),
      agree ? 'Verified report.' : 'Disputed report.'
    );

  if (err && !data) return <Notice>{err}</Notice>;
  if (!data) return <Spinner label="Loading crossing intelligence..." />;

  const c = data.crossing;
  const community = c.statusSource === 'COMMUNITY';
  const visibleSchedules = showAllTrains ? data.schedules : upcoming.length > 0 ? upcoming : data.schedules;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-steel hover:text-navy">
          <ArrowLeft className="h-4 w-4" />
          Back to live board
        </Link>
        {isStaff && (
          <Link
            to="/operator"
            className="inline-flex items-center gap-1.5 rounded-lg border border-navy/25 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-navy hover:text-white transition-colors"
          >
            <Sliders className="h-3.5 w-3.5" />
            Manage in Operator console
          </Link>
        )}
      </div>

      {/* Crossing identity & live aspect header */}
      <header className="rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(13,27,42,0.04)] sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-num rounded-md bg-navy px-2 py-0.5 text-xs font-semibold text-white">
                {c.code}
              </span>
              {c.highway && (
                <span className="rounded-md border border-line bg-subtle/70 px-2 py-0.5 text-xs font-medium text-ink">
                  {c.highway}
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-xs text-steel">
                <MapPin className="h-3.5 w-3.5 text-muted" />
                {c.city}, {c.state}
              </span>
            </div>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">{c.name}</h1>
            <p className="mt-1 text-xs text-steel">
              {c.autoMode ? 'Official status driven automatically by train schedule' : 'Official status set manually by gate staff'} ·
              updated <span className="font-mono-num font-medium text-ink">{timeAgo(c.lastStatusChange)}</span>
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={c.status} pill />
              <SourceTag source={c.statusSource} />
            </div>
            {c.operatorName && (
              <span className="text-xs text-steel">
                Assigned operator: <b className="font-medium text-ink">{c.operatorName}</b>
              </span>
            )}
          </div>
        </div>

        {community && (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-sm text-amber-950">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">
                Commuters report this gate is {STATUS[c.status].label.toLowerCase()} (official status:{' '}
                {STATUS[c.officialStatus].label.toLowerCase()}).
              </p>
              <p className="mt-0.5 text-xs text-amber-900/80">
                Backed by {c.crowdSupport} verified reports ({String(c.crowdConfidence || '').toLowerCase()} consensus).
                Treat the crossing as {STATUS[c.status].label.toLowerCase()} until gate staff confirm.
              </p>
            </div>
          </div>
        )}

        {c.statusNote && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-line bg-subtle/60 px-3.5 py-2.5 text-sm text-ink">
            <MessageSquareWarning className="h-4 w-4 shrink-0 text-navy" />
            <span>{c.statusNote}</span>
          </div>
        )}
      </header>

      {/* Predictive Crossing Closure Engine Banner */}
      <section className="overflow-hidden rounded-2xl bg-navy text-white shadow-md">
        <div className="grid lg:grid-cols-[1.55fr_0.75fr]">
          <div className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                Predictive Crossing Closure Engine
              </span>
              {next && <Confidence level={next.s.confidence} />}
            </div>

            {next ? (
              <div className="mt-4">
                <p className="text-sm text-white/70">
                  {next.kind === 'open' ? 'Estimated reopening in' : 'Estimated next closure in'} ·{' '}
                  <span className="font-mono-num font-semibold text-white">{next.s.trainNumber}</span> {next.s.trainName}
                  {next.s.delayMins > 0 && (
                    <span className="ml-2 rounded bg-amber-400/20 px-1.5 py-0.5 text-xs font-semibold text-amber-300">
                      +{next.s.delayMins}m late
                    </span>
                  )}
                </p>

                <div className="mt-2 flex flex-wrap items-baseline gap-4">
                  <Countdown
                    to={next.kind === 'open' ? next.s.estimatedOpenTime : next.s.estimatedCloseTime}
                    className="text-5xl font-bold tracking-tight text-amber-300 sm:text-6xl"
                  />
                  <span className="text-sm text-white/75">
                    Expected wait <b className="font-mono-num text-white">{next.s.predictedDurationMins} min</b>
                  </span>
                </div>

                {/* Visual 3-node prediction window */}
                <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-white/5 p-3.5 text-xs">
                  <div>
                    <p className="text-white/55">Est. gate shuts</p>
                    <p className="font-mono-num mt-0.5 text-sm font-semibold text-white">
                      {fmtTime(next.s.estimatedCloseTime)}
                    </p>
                  </div>
                  <div className="border-x border-white/10 px-3">
                    <p className="text-white/55">Expected train arrival</p>
                    <p className="font-mono-num mt-0.5 text-sm font-semibold text-amber-300">
                      {fmtTime(next.s.expectedArrival)}
                    </p>
                  </div>
                  <div className="pl-2">
                    <p className="text-white/55">Est. gate reopens</p>
                    <p className="font-mono-num mt-0.5 text-sm font-semibold text-emerald-300">
                      {fmtTime(next.s.estimatedOpenTime)}
                    </p>
                  </div>
                </div>

                {next.s.basis && (
                  <p className="mt-3 text-xs leading-relaxed text-white/75">
                    <b className="text-white">Why this estimate:</b> {next.s.basis}
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-5">
                <p className="font-display text-3xl font-bold text-white">No closures scheduled ahead today</p>
                <p className="mt-1 text-sm text-white/65">
                  The rule-based prediction engine will calculate a new closure window as soon as a train pass is scheduled.
                </p>
              </div>
            )}

            <p className="mt-4 text-[11px] text-white/50">
              Closure estimates combine schedule data, train delay averages, and historical duration patterns at this crossing.
            </p>
          </div>

          {/* Right telemetry strip */}
          <dl className="grid grid-cols-3 border-t border-white/10 bg-white/5 lg:grid-cols-1 lg:border-l lg:border-t-0">
            <div className="flex flex-col justify-center border-r border-white/10 px-5 py-4 lg:border-b lg:border-r-0">
              <dt className="text-[11px] uppercase tracking-wider text-white/55">Closures today</dt>
              <dd className="font-mono-num mt-1 text-3xl font-bold text-white">{data.closuresToday}</dd>
            </div>
            <div className="flex flex-col justify-center border-r border-white/10 px-5 py-4 lg:border-b lg:border-r-0">
              <dt className="text-[11px] uppercase tracking-wider text-white/55">Commuters watching</dt>
              <dd className="font-mono-num mt-1 text-3xl font-bold text-white">{data.subscribers}</dd>
            </div>
            <div className="flex flex-col justify-center px-5 py-4">
              <dt className="text-[11px] uppercase tracking-wider text-white/55">Baseline closure</dt>
              <dd className="font-mono-num mt-1 text-3xl font-bold text-white">{c.avgClosureDurationMins}m</dd>
            </div>
          </dl>
        </div>
      </section>

      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}

      {/* Main workspace: Schedule table + Alerts & Crowdsourced Verification */}
      <div className="grid gap-6 lg:grid-cols-[1.45fr_0.95fr]">
        {/* Schedule Panel */}
        <Panel
          title="Today's train schedule"
          subtitle="Estimated closure and reopening times per train pass"
          action={
            data.schedules.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAllTrains((v) => !v)}
                className="rounded-lg border border-line bg-subtle/50 px-3 py-1 text-xs font-medium text-ink hover:bg-subtle"
              >
                {showAllTrains ? `Active & upcoming (${upcoming.length})` : `Show all (${data.schedules.length})`}
              </button>
            )
          }
          bodyClassName="p-0"
        >
          {data.schedules.length === 0 ? (
            <div className="p-5">
              <Empty icon={TrainFront} title="No trains scheduled today">
                No train passes are scheduled for this crossing today.
              </Empty>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-sm">
                <thead>
                  <tr className="border-b border-line bg-subtle/40 text-left text-[11px] font-semibold uppercase tracking-wider text-steel">
                    <th className="px-5 py-3">Train</th>
                    <th className="px-3 py-3">Est. shuts</th>
                    <th className="px-3 py-3">Est. reopens</th>
                    <th className="px-3 py-3">Duration</th>
                    <th className="px-5 py-3 text-right">State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visibleSchedules.map((s) => {
                    const done = s.status === 'COMPLETED';
                    const active = s.status === 'ACTIVE';
                    return (
                      <tr
                        key={s.id}
                        className={active ? 'bg-red-50/40' : done ? 'bg-subtle/20 text-steel' : 'hover:bg-subtle/30'}
                        title={s.basis || ''}
                      >
                        <td className="px-5 py-3.5 align-top">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono-num rounded bg-subtle px-1.5 py-0.5 text-xs font-semibold text-navy">
                              {s.trainNumber}
                            </span>
                            <span className="font-medium text-ink">{s.trainName}</span>
                            {s.delayMins > 0 && (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">
                                +{s.delayMins}m late
                              </span>
                            )}
                          </div>
                          {s.basis && !done && (
                            <p className="mt-1 max-w-md text-xs leading-relaxed text-steel">{s.basis}</p>
                          )}
                        </td>
                        <td className="font-mono-num whitespace-nowrap px-3 py-3.5 align-top font-medium">
                          {fmtTime(s.estimatedCloseTime)}
                        </td>
                        <td className="font-mono-num whitespace-nowrap px-3 py-3.5 align-top font-medium">
                          {fmtTime(s.estimatedOpenTime)}
                        </td>
                        <td className="px-3 py-3.5 align-top">
                          <span className="font-mono-num font-semibold">{s.predictedDurationMins} min</span>
                          {!done && (
                            <div className="mt-1">
                              <Confidence level={s.confidence} />
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right align-top">
                          {active ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                              <span className="h-1.5 w-1.5 rounded-full bg-red-600" />
                              Passing
                            </span>
                          ) : done ? (
                            <span className="text-xs text-muted">Passed</span>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                              Upcoming
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        {/* Right rail: Alerts + Crowdsourced verification */}
        <div className="space-y-6">
          {/* Subscription Alerts */}
          <Panel title="Closure alerts" subtitle="Get notified before this gate shuts">
            {user ? (
              <div className="space-y-3 text-sm">
                {sub ? (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-medium text-emerald-900">
                    <Bell className="h-4 w-4 shrink-0 text-emerald-700" />
                    <span>Watching — alert sent {sub.alertBeforeMins} min before estimated closure.</span>
                  </div>
                ) : (
                  <p className="text-xs text-steel">Choose how early you want a real-time alert before trains pass here.</p>
                )}

                <div className="grid grid-cols-4 gap-1.5">
                  {[5, 10, 15, 30].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setAlertMins(m)}
                      className={`font-mono-num rounded-lg border py-1.5 text-xs font-semibold transition-colors ${
                        Number(alertMins) === m
                          ? 'border-navy bg-navy text-white'
                          : 'border-line bg-subtle/40 text-ink hover:border-line-strong'
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>

                <div className="flex gap-2">
                  <Btn className="flex-1" onClick={watch}>
                    <Bell className="h-4 w-4" />
                    {sub ? 'Update alert time' : 'Watch this crossing'}
                  </Btn>
                  {sub && (
                    <Btn tone="ghost" onClick={unwatch} title="Stop watching">
                      <BellOff className="h-4 w-4" />
                    </Btn>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-steel">
                <Link to="/login" className="font-semibold text-navy underline">
                  Log in
                </Link>{' '}
                to subscribe to pre-closure alerts for this crossing.
              </p>
            )}
          </Panel>

          {/* Crowdsourced Verification */}
          <Panel
            title="Commuter verification"
            subtitle="At the crossing? Confirm what you see or report a mismatch"
            action={
              <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-2.5 py-0.5 text-xs font-medium text-steel">
                <Users className="h-3.5 w-3.5" />
                {reports.length} live
              </span>
            }
          >
            {user ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Observed gate status">
                  {STATUS_KEYS.map((k) => {
                    const selected = form.status === k;
                    const s = STATUS[k];
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setForm({ ...form, status: k })}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-all ${
                          selected
                            ? 'border-navy bg-navy text-white shadow-xs'
                            : 'border-line bg-white text-ink hover:border-line-strong'
                        }`}
                      >
                        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${s.lamp}`} />
                        <span className="truncate">{s.label}</span>
                        {k === c.status && (
                          <span className={`ml-auto text-[10px] ${selected ? 'text-white/75' : 'text-muted'}`}>
                            shown
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <input
                  className={inputCls}
                  placeholder="Optional note (e.g. barrier down, goods train passing)"
                  maxLength={250}
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                />

                <Btn className="w-full" onClick={sendReport} tone={form.status === c.status ? 'go' : 'navy'}>
                  <ShieldCheck className="h-4 w-4" />
                  {form.status === c.status
                    ? `Confirm gate is ${STATUS[form.status].label.toLowerCase()}`
                    : `Report gate as ${STATUS[form.status].label.toLowerCase()}`}
                </Btn>
              </div>
            ) : (
              <p className="text-sm text-steel">
                <Link to="/login" className="font-semibold text-navy underline">
                  Log in
                </Link>{' '}
                to report or verify live gate conditions.
              </p>
            )}

            <div className="mt-5 border-t border-line pt-4">
              <div className="mb-3 flex items-center justify-between text-xs text-steel">
                <span className="font-semibold text-ink">Active commuter reports (15 min window)</span>
                <Clock className="h-3.5 w-3.5" />
              </div>

              {reports.length === 0 ? (
                <p className="rounded-lg bg-subtle/40 px-3 py-4 text-center text-xs text-steel">
                  No recent reports. If the gate disagrees with the board, submit a report above.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {reports.map((r) => {
                    const correction = r.reportedStatus !== r.displayedStatus;
                    const totalVotes = Math.max(1, r.agree + r.disagree);
                    const pct = Math.round((r.agree / totalVotes) * 100);
                    return (
                      <li key={r.id} className="rounded-xl border border-line bg-subtle/25 p-3 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-ink">{r.mine ? 'You' : r.userName}</span>
                          <span className="font-mono-num text-[11px] text-muted">{timeAgo(r.createdAt)}</span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="text-steel">{correction ? 'Reported:' : 'Confirmed:'}</span>
                          <StatusBadge status={r.reportedStatus} pill />
                          {correction && (
                            <span className="text-[11px] text-steel">
                              (shown: {STATUS[r.displayedStatus].label.toLowerCase()})
                            </span>
                          )}
                        </div>

                        {r.reason && <p className="mt-1.5 text-xs text-ink/85">{r.reason}</p>}

                        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-line">
                          <div className="h-full bg-go transition-all" style={{ width: `${pct}%` }} />
                        </div>

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono-num text-[11px] text-steel">
                            {r.agree} verified · {r.disagree} disputed
                          </span>
                          {user && !r.mine && (
                            <div className="flex gap-1.5">
                              <Btn
                                size="xs"
                                tone={r.myVote === 'AGREE' ? 'go' : 'ghost'}
                                onClick={() => vote(r, true)}
                              >
                                <ThumbsUp className="h-3 w-3" />
                                Verify
                              </Btn>
                              <Btn
                                size="xs"
                                tone={r.myVote === 'DISAGREE' ? 'stop' : 'ghost'}
                                onClick={() => vote(r, false)}
                              >
                                <ThumbsDown className="h-3 w-3" />
                                Dispute
                              </Btn>
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              <p className="mt-3 text-[11px] leading-relaxed text-steel">
                When enough commuters verify a discrepancy, RailGate elevates the status to{' '}
                <b className="text-ink">Commuter report</b> and notifies operators immediately.
              </p>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
