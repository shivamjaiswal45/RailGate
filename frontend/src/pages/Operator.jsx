import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Plus,
  RotateCcw,
  ShieldAlert,
  TrainFront,
  Users,
  X,
} from 'lucide-react';
import api, { errMsg } from '../lib/api';
import { subscribe } from '../lib/ws';
import CrossingAnalytics from '../components/CrossingAnalytics';
import Countdown from '../components/Countdown';
import { Btn, Confidence, Empty, Notice, Panel, Spinner, StatusBadge, inputCls, selectCls } from '../components/ui';
import { STATUS, fmtDateTime, fmtTime, timeAgo, todayIST } from '../lib/format';

const SET = [
  ['OPEN', 'Open gate', 'go'],
  ['CLOSING_SOON', 'Closing soon', 'wait'],
  ['CLOSED', 'Close gate', 'stop'],
  ['MAINTENANCE', 'Maintenance', 'steel'],
];

export default function Operator() {
  const [list, setList] = useState(null);
  const [sel, setSel] = useState(null);
  const [data, setData] = useState(null);
  const [reports, setReports] = useState([]);
  const [trains, setTrains] = useState([]);
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState(null);
  const [newSched, setNewSched] = useState({ trainId: '', time: '' });
  const [delays, setDelays] = useState({});

  useEffect(() => {
    api
      .get('/operator/crossings')
      .then((r) => {
        setList(r.data);
        if (r.data[0]) setSel(r.data[0].id);
      })
      .catch((e) => setMsg({ tone: 'error', text: errMsg(e) }));
    api.get('/trains').then((r) => setTrains(r.data)).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    if (!sel) return;
    try {
      const [d, rep] = await Promise.all([api.get(`/crossings/${sel}`), api.get(`/crossings/${sel}/reports`)]);
      setData(d.data);
      setReports(rep.data);
    } catch (e) {
      setMsg({ tone: 'error', text: errMsg(e) });
    }
  }, [sel]);

  useEffect(() => {
    setData(null);
    load();
    if (!sel) return undefined;
    const off = subscribe(`/topic/crossing/${sel}`, () => load());
    const t = setInterval(load, 30000);
    return () => {
      off();
      clearInterval(t);
    };
  }, [sel, load]);

  async function run(fn, okText) {
    setMsg(null);
    try {
      await fn();
      if (okText) setMsg({ tone: 'ok', text: okText });
      load();
    } catch (e) {
      setMsg({ tone: 'error', text: errMsg(e) });
    }
  }

  const setStatus = (status) =>
    run(() => api.patch(`/crossings/${sel}/status`, { status, note }), `Gate set to ${STATUS[status].label.toLowerCase()}.`).then(
      () => setNote('')
    );
  const resumeAuto = () =>
    run(() => api.patch(`/crossings/${sel}/status`, { autoMode: true }), 'Automatic schedule control resumed.');
  const saveDelay = (s, val) =>
    run(
      () => api.patch(`/schedules/${s.id}/delay`, { delayMins: Number(val ?? delays[s.id] ?? s.delayMins) }),
      'Train delay updated and subscribers notified.'
    );
  const cancelTrain = (s) => run(() => api.delete(`/schedules/${s.id}`), 'Train removed from today’s crossing schedule.');
  const resolve = (r) => run(() => api.patch(`/reports/${r.id}/resolve`), 'Commuter report dismissed.');
  const addTrain = () =>
    run(async () => {
      await api.post('/schedules', {
        trainId: Number(newSched.trainId),
        crossingId: Number(sel),
        date: todayIST(),
        scheduledTime: newSched.time,
      });
      setNewSched({ trainId: '', time: '' });
    }, 'Train pass added to today’s schedule.');

  if (!list) return msg ? <Notice>{msg.text}</Notice> : <Spinner label="Loading operator console..." />;
  if (list.length === 0) {
    return (
      <Empty icon={ShieldAlert} title="No crossings assigned">
        Ask an administrator to assign one or more crossings to your operator account from the Admin panel.
      </Empty>
    );
  }

  const c = data?.crossing;
  const live = data ? data.schedules.filter((s) => s.status === 'UPCOMING' || s.status === 'ACTIVE') : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-num text-[11px] font-semibold uppercase tracking-widest text-steel">
            Gate control desk
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">Operator console</h1>
        </div>
        <select
          className={`${selectCls} min-w-[240px] font-medium`}
          value={sel || ''}
          onChange={(e) => setSel(Number(e.target.value))}
          aria-label="Select crossing"
        >
          {list.map((x) => (
            <option key={x.id} value={x.id}>
              {x.code} · {x.name}
            </option>
          ))}
        </select>
      </div>

      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}

      {!c ? (
        <Spinner label="Loading crossing state..." />
      ) : (
        <>
          {/* Live Status Banner */}
          <section className="rounded-2xl bg-navy p-6 text-white shadow-md">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-num rounded bg-white/15 px-2 py-0.5 text-xs font-semibold">
                    {c.code}
                  </span>
                  <span className="text-sm text-white/75">{c.name}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      c.autoMode ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {c.autoMode ? 'Auto-schedule active' : 'Manual override'}
                  </span>
                </div>

                <p className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl">
                  {STATUS[c.officialStatus].label}
                </p>

                <p className="mt-1 text-xs text-white/65">
                  Updated <span className="font-mono-num">{timeAgo(c.lastStatusChange)}</span>
                  {c.statusNote ? ` · "${c.statusNote}"` : ''}
                </p>

                {c.statusSource === 'COMMUNITY' && (
                  <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/20 px-3 py-2 text-xs font-medium text-amber-200">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
                    <span>
                      Commuter consensus says <b>{STATUS[c.status].label}</b> ({c.crowdSupport} verified). Verify the gate
                      state.
                    </span>
                  </div>
                )}
              </div>

              {live[0] && (
                <div className="rounded-xl border border-white/10 bg-white/5 px-5 py-3.5 text-left sm:text-right">
                  <p className="text-xs text-white/65">
                    {live[0].status === 'ACTIVE' ? 'Estimated reopening in' : 'Next train pass in'}
                  </p>
                  <Countdown
                    to={live[0].status === 'ACTIVE' ? live[0].estimatedOpenTime : live[0].estimatedCloseTime}
                    className="mt-0.5 block text-4xl font-bold text-amber-300"
                  />
                  <p className="mt-1 text-[11px] text-white/60">
                    <span className="font-mono-num">{live[0].trainNumber}</span> {live[0].trainName}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Gate Control Deck */}
          <Panel
            title="Manual gate control"
            subtitle="One-tap signal override broadcasts immediately to connected commuters via WebSocket"
            action={
              <Btn tone="ghost" size="sm" onClick={resumeAuto} disabled={c.autoMode}>
                <RotateCcw className="h-3.5 w-3.5" />
                Resume auto schedule
              </Btn>
            }
          >
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {SET.map(([key, label, tone]) => {
                const isCurrentManual = c.officialStatus === key && !c.autoMode;
                return (
                  <Btn
                    key={key}
                    tone={tone}
                    className={`py-4 text-sm sm:py-5 sm:text-base ${
                      isCurrentManual ? 'ring-3 ring-navy/30 ring-offset-2' : ''
                    }`}
                    onClick={() => setStatus(key)}
                    disabled={isCurrentManual}
                  >
                    {isCurrentManual && <CheckCircle2 className="h-4 w-4" />}
                    {label}
                  </Btn>
                );
              })}
            </div>
            <div className="mt-3">
              <input
                className={inputCls}
                placeholder="Optional commuter notice (e.g. signal maintenance, goods train shunting)"
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </Panel>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Today's trains & delays */}
            <Panel title={`Upcoming trains (${live.length})`} subtitle="Adjust delays or add unscheduled train passes">
              {live.length === 0 ? (
                <Empty icon={TrainFront} title="Clear schedule ahead">
                  No remaining trains scheduled at this crossing today.
                </Empty>
              ) : (
                <ul className="divide-y divide-line">
                  {live.map((s) => {
                    const currentDelay = delays[s.id] ?? s.delayMins;
                    return (
                      <li key={s.id} className="space-y-2.5 py-3.5 first:pt-0">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono-num rounded bg-subtle px-1.5 py-0.5 text-xs font-semibold text-navy">
                                {s.trainNumber}
                              </span>
                              <span className="text-sm font-semibold text-ink">{s.trainName}</span>
                              {s.status === 'ACTIVE' && (
                                <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-800">
                                  Passing now
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-steel">
                              <span className="font-mono-num">
                                Shuts {fmtTime(s.estimatedCloseTime)} &rarr; {fmtTime(s.estimatedOpenTime)} ({s.predictedDurationMins}m)
                              </span>
                              <Confidence level={s.confidence} />
                            </div>
                          </div>
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-stop hover:bg-red-50"
                            onClick={() => cancelTrain(s)}
                          >
                            <X className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <label className="text-xs font-medium text-steel" htmlFor={`d${s.id}`}>
                            Delay:
                          </label>
                          <div className="flex items-center gap-1">
                            {[0, 5, 10, 15].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => {
                                  setDelays({ ...delays, [s.id]: preset });
                                  saveDelay(s, preset);
                                }}
                                className={`font-mono-num rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                                  Number(currentDelay) === preset
                                    ? 'border-navy bg-navy text-white'
                                    : 'border-line bg-white text-steel hover:text-ink'
                                }`}
                              >
                                {preset === 0 ? 'On time' : `+${preset}m`}
                              </button>
                            ))}
                          </div>
                          <div className="ml-auto flex items-center gap-1.5">
                            <input
                              id={`d${s.id}`}
                              type="number"
                              min="0"
                              max="600"
                              className="font-mono-num w-16 rounded-lg border border-line bg-white px-2 py-1 text-xs"
                              value={currentDelay}
                              onChange={(e) => setDelays({ ...delays, [s.id]: e.target.value })}
                            />
                            <Btn tone="ghost" size="xs" onClick={() => saveDelay(s)}>
                              Save
                            </Btn>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                <select
                  className={`${selectCls} min-w-[180px] flex-1`}
                  value={newSched.trainId}
                  onChange={(e) => setNewSched({ ...newSched, trainId: e.target.value })}
                >
                  <option value="">Add train pass...</option>
                  {trains.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.trainNumber} · {t.trainName}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  className={`${inputCls} w-32`}
                  value={newSched.time}
                  onChange={(e) => setNewSched({ ...newSched, time: e.target.value })}
                />
                <Btn size="sm" disabled={!newSched.trainId || !newSched.time} onClick={addTrain}>
                  <Plus className="h-4 w-4" />
                  Add
                </Btn>
              </div>
            </Panel>

            {/* Commuter Reports */}
            <Panel
              title={`Commuter reports (${reports.length})`}
              subtitle={`${data.subscribers} commuters watching this crossing`}
              action={
                <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-2.5 py-0.5 text-xs font-medium text-steel">
                  <Users className="h-3.5 w-3.5" />
                  15m window
                </span>
              }
            >
              {reports.length === 0 ? (
                <Empty icon={Clock} title="No live reports">
                  Commuter confirmations and discrepancy reports from the last 15 minutes appear here.
                </Empty>
              ) : (
                <ul className="divide-y divide-line">
                  {reports.map((r) => (
                    <li key={r.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-ink">{r.userName}</span>
                          <StatusBadge status={r.reportedStatus} pill />
                          {r.reportedStatus === r.displayedStatus && (
                            <span className="text-xs text-steel">(confirming)</span>
                          )}
                        </div>
                        {r.reason && <p className="mt-1 text-xs text-ink/85">{r.reason}</p>}
                        <p className="font-mono-num mt-1 text-[11px] text-steel">
                          {r.agree} verified · {r.disagree} disputed · {fmtDateTime(r.createdAt)}
                        </p>
                      </div>
                      <Btn tone="ghost" size="xs" onClick={() => resolve(r)}>
                        Dismiss
                      </Btn>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          <Panel title="Crossing analytics" subtitle="30-day closure patterns, peak hours, and actual vs predicted durations">
            <CrossingAnalytics crossingId={c.id} />
          </Panel>
        </>
      )}
    </div>
  );
}
