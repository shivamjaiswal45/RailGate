import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  Download,
  LayoutDashboard,
  MapPin,
  Plus,
  TrainFront,
  Users,
} from 'lucide-react';
import api, { errMsg } from '../lib/api';
import CrossingAnalytics from '../components/CrossingAnalytics';
import { Btn, Empty, Notice, Panel, Spinner, StatusBadge, inputCls, selectCls } from '../components/ui';
import { fmtDateTime, fmtTime, todayIST } from '../lib/format';

const TABS = [
  ['Overview', LayoutDashboard],
  ['Crossings', MapPin],
  ['Trains', TrainFront],
  ['Schedules', CalendarClock],
  ['Users', Users],
];

function useFlash() {
  const [msg, setMsg] = useState(null);
  const run = async (fn, okText) => {
    setMsg(null);
    try {
      await fn();
      if (okText) setMsg({ tone: 'ok', text: okText });
      return true;
    } catch (e) {
      setMsg({ tone: 'error', text: errMsg(e) });
      return false;
    }
  };
  return [msg, run];
}

/* ------------------------------------------------------------ overview */
function Overview() {
  const [d, setD] = useState(null);
  const [crossings, setCrossings] = useState([]);
  const [sel, setSel] = useState('');
  const [err, setErr] = useState('');
  const [hoverDay, setHoverDay] = useState(null);

  useEffect(() => {
    api.get('/admin/dashboard').then((r) => setD(r.data)).catch((e) => setErr(errMsg(e)));
    api
      .get('/crossings')
      .then((r) => {
        setCrossings(r.data);
        if (r.data[0]) setSel(r.data[0].id);
      })
      .catch(() => {});
  }, []);

  async function exportCsv() {
    const r = await api.get('/admin/export/closures', { responseType: 'blob' });
    const url = URL.createObjectURL(r.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'railgate-closures-30-days.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  if (err) return <Notice>{err}</Notice>;
  if (!d) return <Spinner label="Loading platform telemetry..." />;

  const maxG = Math.max(1, ...d.userGrowth.map((x) => x.count));
  const maxClosures = Math.max(1, ...d.mostDisrupted.map((x) => x.closures));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ['Crossings', d.crossings, ''],
          ['Closed now', d.currentlyClosed, d.currentlyClosed > 0 ? 'text-stop' : ''],
          ['Trains', d.trains, ''],
          ['Users', d.users, ''],
          ['Operators', d.operators, ''],
          ['Open reports', d.openReports, d.openReports > 0 ? 'text-wait-ink' : ''],
        ].map(([label, val, accent]) => (
          <div key={label} className="rounded-xl border border-line bg-surface px-4 py-3.5 shadow-[0_1px_2px_rgba(13,27,42,0.04)]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-steel">{label}</p>
            <p className={`font-mono-num mt-1 text-3xl font-bold leading-tight text-ink ${accent}`}>{val}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title="Most disrupted crossings (30d)"
          subtitle="Ranked by total gate closures logged"
          action={
            <Btn tone="ghost" size="xs" onClick={exportCsv}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Btn>
          }
        >
          {d.mostDisrupted.length === 0 ? (
            <Empty icon={Activity} title="No closures logged yet">
              Disruption rankings populate automatically as gates cycle through closures.
            </Empty>
          ) : (
            <ol className="space-y-3 text-sm">
              {d.mostDisrupted.map((t, i) => (
                <li key={t.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-ink">
                      <span className="font-mono-num mr-2 text-xs text-muted">{String(i + 1).padStart(2, '0')}</span>
                      {t.name}{' '}
                      <span className="font-mono-num rounded bg-subtle px-1.5 py-0.5 text-[10px] font-semibold text-navy">
                        {t.code}
                      </span>
                    </span>
                    <span className="font-mono-num shrink-0 text-xs text-steel">
                      {t.closures} closures · avg {t.avgDurationMins}m
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                    <div
                      className="h-full rounded-full bg-navy"
                      style={{ width: `${Math.max(6, Math.round((t.closures / maxClosures) * 100))}%` }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title="Crossings without operator" subtitle="Crossings relying solely on schedules and crowd reports">
          {d.withoutOperator.length === 0 ? (
            <Empty title="100% staffed">Every active crossing has an assigned operator.</Empty>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {d.withoutOperator.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-wait" />
                    <span className="font-medium text-ink">{c.name}</span>
                  </div>
                  <span className="font-mono-num text-xs text-steel">
                    {c.code} · {c.city}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel
        title="New sign-ups (last 14 days)"
        action={
          <span className="font-mono-num rounded-md border border-line bg-subtle/50 px-2.5 py-1 text-xs text-steel">
            {hoverDay ? `${hoverDay.date}: ${hoverDay.count} users` : 'Hover bar for daily count'}
          </span>
        }
      >
        <div className="flex h-28 items-end gap-1.5 pt-2">
          {d.userGrowth.map((x) => (
            <button
              key={x.date}
              type="button"
              onMouseEnter={() => setHoverDay(x)}
              onMouseLeave={() => setHoverDay(null)}
              className="group flex h-full flex-1 flex-col justify-end focus:outline-none"
              title={`${x.date}: ${x.count}`}
            >
              <div
                className="w-full rounded-t bg-navy/85 transition-colors group-hover:bg-navy"
                style={{ height: `${(x.count / maxG) * 100}%`, minHeight: x.count ? 4 : 2, opacity: x.count ? 1 : 0.18 }}
              />
            </button>
          ))}
        </div>
      </Panel>

      <Panel
        title="Crossing deep-dive analytics"
        action={
          <select
            className={selectCls}
            value={sel}
            onChange={(e) => setSel(e.target.value)}
            aria-label="Select crossing for analytics"
          >
            {crossings.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>
        }
      >
        {sel ? <CrossingAnalytics crossingId={sel} /> : <Empty>No crossings registered.</Empty>}
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------ crossings */
const EMPTY_C = {
  name: '',
  code: '',
  city: '',
  state: '',
  highway: '',
  latitude: '',
  longitude: '',
  avgClosureDurationMins: 8,
};

function Crossings() {
  const [list, setList] = useState([]);
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(EMPTY_C);
  const [editing, setEditing] = useState(null);
  const [msg, run] = useFlash();

  const load = useCallback(() => {
    api.get('/crossings').then((r) => setList(r.data));
    api.get('/admin/users').then((r) => setUsers(r.data.filter((u) => u.role !== 'USER' && u.active)));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const body = () => ({
    ...form,
    latitude: Number(form.latitude),
    longitude: Number(form.longitude),
    avgClosureDurationMins: Number(form.avgClosureDurationMins),
  });

  async function save(e) {
    e.preventDefault();
    const ok = await run(
      () => (editing ? api.put(`/crossings/${editing}`, body()) : api.post('/crossings', body())),
      editing ? 'Crossing updated.' : 'Crossing created.'
    );
    if (ok) {
      setForm(EMPTY_C);
      setEditing(null);
      load();
    }
  }

  const edit = (c) => {
    setEditing(c.id);
    setForm({
      name: c.name,
      code: c.code,
      city: c.city,
      state: c.state,
      highway: c.highway || '',
      latitude: c.latitude,
      longitude: c.longitude,
      avgClosureDurationMins: c.avgClosureDurationMins,
    });
  };
  const remove = async (c) => {
    if (confirm(`Deactivate ${c.name}? It will be hidden from the public board.`)) {
      if (await run(() => api.delete(`/crossings/${c.id}`), 'Crossing deactivated.')) load();
    }
  };
  const assign = async (c, userId) => {
    if (await run(() => api.patch(`/admin/crossings/${c.id}/operator`, { userId: userId ? Number(userId) : null }), 'Operator assigned.'))
      load();
  };
  const f = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <div className="space-y-5">
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <Panel title={editing ? 'Edit crossing' : 'Register new crossing'}>
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input className={inputCls} placeholder="Crossing name" required {...f('name')} />
          <input className={`${inputCls} font-mono-num`} placeholder="Code (e.g. NDA-18)" required disabled={!!editing} {...f('code')} />
          <input className={inputCls} placeholder="City" required {...f('city')} />
          <input className={inputCls} placeholder="State" required {...f('state')} />
          <input className={inputCls} placeholder="Highway (optional)" {...f('highway')} />
          <input className={inputCls} placeholder="Latitude" type="number" step="any" required {...f('latitude')} />
          <input className={inputCls} placeholder="Longitude" type="number" step="any" required {...f('longitude')} />
          <input className={inputCls} placeholder="Default wait (min)" type="number" min="1" max="120" {...f('avgClosureDurationMins')} />
          <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
            <Btn type="submit">
              <Plus className="h-4 w-4" />
              {editing ? 'Save changes' : 'Add crossing'}
            </Btn>
            {editing && (
              <Btn
                tone="ghost"
                type="button"
                onClick={() => {
                  setEditing(null);
                  setForm(EMPTY_C);
                }}
              >
                Cancel
              </Btn>
            )}
          </div>
        </form>
      </Panel>

      <Panel title={`Registered crossings (${list.length})`} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[42rem] text-sm">
            <thead>
              <tr className="border-b border-line bg-subtle/40 text-left text-[11px] font-semibold uppercase tracking-wider text-steel">
                <th className="px-5 py-3">Crossing</th>
                <th className="px-3 py-3">Live status</th>
                <th className="px-3 py-3">Operator</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((c) => (
                <tr key={c.id} className="hover:bg-subtle/25">
                  <td className="px-5 py-3">
                    <span className="font-semibold text-ink">{c.name}</span>
                    <span className="mt-0.5 block text-xs text-steel">
                      <span className="font-mono-num">{c.code}</span> · {c.city}, {c.state}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={c.status} pill />
                  </td>
                  <td className="px-3 py-3">
                    <select
                      className={selectCls}
                      value={c.operatorId || ''}
                      onChange={(e) => assign(c, e.target.value)}
                      aria-label={`Operator for ${c.name}`}
                    >
                      <option value="">Unassigned</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="space-x-3 px-5 py-3 text-right text-xs font-semibold">
                    <button type="button" className="text-navy hover:underline" onClick={() => edit(c)}>
                      Edit
                    </button>
                    <button type="button" className="text-stop hover:underline" onClick={() => remove(c)}>
                      Deactivate
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------ trains */
function Trains() {
  const [list, setList] = useState([]);
  const [form, setForm] = useState({ trainNumber: '', trainName: '', fromStation: '', toStation: '' });
  const [msg, run] = useFlash();
  const load = useCallback(() => api.get('/trains').then((r) => setList(r.data)), []);
  useEffect(() => {
    load();
  }, [load]);

  async function add(e) {
    e.preventDefault();
    if (await run(() => api.post('/trains', form), 'Train registered.')) {
      setForm({ trainNumber: '', trainName: '', fromStation: '', toStation: '' });
      load();
    }
  }
  const remove = async (t) => {
    if (await run(() => api.delete(`/trains/${t.id}`), 'Train deactivated.')) load();
  };
  const f = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <div className="space-y-5">
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <Panel title="Add a train">
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input className={`${inputCls} font-mono-num`} placeholder="Train number" required {...f('trainNumber')} />
          <input className={inputCls} placeholder="Train name" required {...f('trainName')} />
          <input className={inputCls} placeholder="Origin station" required {...f('fromStation')} />
          <input className={inputCls} placeholder="Destination station" required {...f('toStation')} />
          <Btn type="submit">
            <Plus className="h-4 w-4" />
            Add train
          </Btn>
        </form>
      </Panel>
      <Panel title={`Registered trains (${list.length})`} bodyClassName="p-0">
        <ul className="divide-y divide-line text-sm">
          {list.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 hover:bg-subtle/25">
              <div>
                <span className="font-mono-num mr-2 rounded bg-subtle px-1.5 py-0.5 text-xs font-semibold text-navy">
                  {t.trainNumber}
                </span>
                <span className="font-semibold text-ink">{t.trainName}</span>
                <span className="ml-2 text-xs text-steel">
                  {t.fromStation} &rarr; {t.toStation}
                </span>
              </div>
              <button type="button" className="text-xs font-semibold text-stop hover:underline" onClick={() => remove(t)}>
                Deactivate
              </button>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------ schedules */
function Schedules() {
  const [date, setDate] = useState(todayIST());
  const [list, setList] = useState([]);
  const [trains, setTrains] = useState([]);
  const [crossings, setCrossings] = useState([]);
  const [form, setForm] = useState({ trainId: '', crossingId: '', time: '' });
  const [delays, setDelays] = useState({});
  const [msg, run] = useFlash();

  const load = useCallback(() => api.get('/schedules', { params: { date } }).then((r) => setList(r.data)), [date]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    api.get('/trains').then((r) => setTrains(r.data));
    api.get('/crossings').then((r) => setCrossings(r.data));
  }, []);

  async function add(e) {
    e.preventDefault();
    const ok = await run(
      () =>
        api.post('/schedules', {
          trainId: Number(form.trainId),
          crossingId: Number(form.crossingId),
          date,
          scheduledTime: form.time,
        }),
      'Train pass scheduled.'
    );
    if (ok) {
      setForm({ ...form, time: '' });
      load();
    }
  }
  const saveDelay = async (s) => {
    if (await run(() => api.patch(`/schedules/${s.id}/delay`, { delayMins: Number(delays[s.id] ?? s.delayMins) }), 'Delay updated.'))
      load();
  };
  const cancel = async (s) => {
    if (await run(() => api.delete(`/schedules/${s.id}`), 'Schedule cancelled.')) load();
  };

  return (
    <div className="space-y-5">
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <Panel
        title="Schedule a train pass"
        subtitle="Gate shuts 3 min before expected arrival and reopens based on historical crossing duration"
      >
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select className={inputCls} required value={form.trainId} onChange={(e) => setForm({ ...form, trainId: e.target.value })}>
            <option value="">Select train...</option>
            {trains.map((t) => (
              <option key={t.id} value={t.id}>
                {t.trainNumber} · {t.trainName}
              </option>
            ))}
          </select>
          <select className={inputCls} required value={form.crossingId} onChange={(e) => setForm({ ...form, crossingId: e.target.value })}>
            <option value="">Select crossing...</option>
            {crossings.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>
          <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} required />
          <input type="time" className={inputCls} required value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
          <Btn type="submit">
            <Plus className="h-4 w-4" />
            Add pass
          </Btn>
        </form>
      </Panel>

      <Panel title={`Schedule for ${date} (${list.length})`} bodyClassName="p-0">
        {list.length === 0 ? (
          <div className="p-5">
            <Empty icon={CalendarClock} title="No passes scheduled">
              Add a train pass above or pick a different date.
            </Empty>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle/40 text-left text-[11px] font-semibold uppercase tracking-wider text-steel">
                  <th className="px-5 py-3">Crossing</th>
                  <th className="px-3 py-3">Train</th>
                  <th className="px-3 py-3">Est. shuts</th>
                  <th className="px-3 py-3">Delay (min)</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {list.map((s) => (
                  <tr key={s.id} className={s.status === 'COMPLETED' ? 'bg-subtle/20 text-steel' : 'hover:bg-subtle/25'}>
                    <td className="px-5 py-3 font-medium text-ink">{s.crossingName}</td>
                    <td className="px-3 py-3">
                      <span className="font-mono-num mr-1.5 text-xs font-semibold text-navy">{s.trainNumber}</span>
                      {s.trainName}
                    </td>
                    <td className="font-mono-num px-3 py-3">{fmtTime(s.estimatedCloseTime)}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="0"
                          max="600"
                          className="font-mono-num w-16 rounded-lg border border-line bg-white px-2 py-1 text-xs"
                          value={delays[s.id] ?? s.delayMins}
                          onChange={(e) => setDelays({ ...delays, [s.id]: e.target.value })}
                          disabled={s.status === 'COMPLETED'}
                        />
                        <button
                          type="button"
                          className="text-xs font-semibold text-navy hover:underline disabled:opacity-40"
                          onClick={() => saveDelay(s)}
                          disabled={s.status === 'COMPLETED'}
                        >
                          Save
                        </button>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button type="button" className="text-xs font-semibold text-stop hover:underline" onClick={() => cancel(s)}>
                        Cancel
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------ users */
function UsersTab() {
  const [list, setList] = useState([]);
  const [msg, run] = useFlash();
  const load = useCallback(() => api.get('/admin/users').then((r) => setList(r.data)), []);
  useEffect(() => {
    load();
  }, [load]);

  const setRole = async (u, role) => {
    if (await run(() => api.patch(`/admin/users/${u.id}/role`, { role }), 'User role updated.')) load();
  };
  const setActive = async (u) => {
    if (await run(() => api.patch(`/admin/users/${u.id}/active`, { active: !u.active }), u.active ? 'Account deactivated.' : 'Account reactivated.'))
      load();
  };

  return (
    <div className="space-y-4">
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <Panel title={`Platform accounts (${list.length})`} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[38rem] text-sm">
            <thead>
              <tr className="border-b border-line bg-subtle/40 text-left text-[11px] font-semibold uppercase tracking-wider text-steel">
                <th className="px-5 py-3">User</th>
                <th className="px-3 py-3">Joined</th>
                <th className="px-3 py-3">Role</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((u) => (
                <tr key={u.id} className={u.active ? 'hover:bg-subtle/25' : 'bg-subtle/30 text-steel'}>
                  <td className="px-5 py-3">
                    <span className="font-semibold text-ink">{u.name}</span>
                    <span className="block text-xs text-steel">{u.email}</span>
                  </td>
                  <td className="font-mono-num px-3 py-3 text-xs text-steel">{fmtDateTime(u.createdAt)}</td>
                  <td className="px-3 py-3">
                    <select
                      className={selectCls}
                      value={u.role}
                      onChange={(e) => setRole(u, e.target.value)}
                      aria-label={`Role for ${u.name}`}
                    >
                      <option>USER</option>
                      <option>OPERATOR</option>
                      <option>ADMIN</option>
                    </select>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      className={`text-xs font-semibold hover:underline ${u.active ? 'text-stop' : 'text-navy'}`}
                      onClick={() => setActive(u)}
                    >
                      {u.active ? 'Deactivate' : 'Reactivate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

export default function Admin() {
  const [tab, setTab] = useState('Overview');
  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono-num text-[11px] font-semibold uppercase tracking-widest text-steel">
          Platform administration
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">Admin console</h1>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-line bg-surface p-1.5 shadow-[0_1px_2px_rgba(13,27,42,0.04)]" role="tablist">
        {TABS.map(([t, Icon]) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              tab === t ? 'bg-navy text-white shadow-xs' : 'text-steel hover:bg-subtle/60 hover:text-ink'
            }`}
          >
            <Icon className="h-4 w-4" />
            {t}
          </button>
        ))}
      </div>

      {tab === 'Overview' && <Overview />}
      {tab === 'Crossings' && <Crossings />}
      {tab === 'Trains' && <Trains />}
      {tab === 'Schedules' && <Schedules />}
      {tab === 'Users' && <UsersTab />}
    </div>
  );
}
