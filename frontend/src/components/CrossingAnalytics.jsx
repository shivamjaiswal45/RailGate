import { useEffect, useState } from 'react';
import { Activity, BarChart3, Clock, Users } from 'lucide-react';
import api, { errMsg } from '../lib/api';
import { Empty, Notice, Spinner } from './ui';
import { fmtDateTime } from '../lib/format';

function Stat({ label, value, hint, accent = '' }) {
  return (
    <div className="rounded-xl border border-line bg-subtle/40 px-3.5 py-3">
      <p className="text-[11px] font-medium uppercase tracking-wider text-steel">{label}</p>
      <p className={`mt-1 font-display text-2xl font-bold leading-tight text-ink ${accent}`}>{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-steel">{hint}</p>}
    </div>
  );
}

const SOURCE_LABELS = {
  MANUAL: { label: 'Operator', cls: 'bg-slate-100 text-slate-700' },
  CROWD: { label: 'Commuters', cls: 'bg-amber-50 text-amber-900' },
  SCHEDULE: { label: 'Schedule', cls: 'bg-emerald-50 text-emerald-800' },
};

export default function CrossingAnalytics({ crossingId }) {
  const [a, setA] = useState(null);
  const [err, setErr] = useState('');
  const [hoverHour, setHoverHour] = useState(null);

  useEffect(() => {
    let alive = true;
    setA(null);
    setErr('');
    api
      .get(`/crossings/${crossingId}/analytics`)
      .then((r) => alive && setA(r.data))
      .catch((e) => alive && setErr(errMsg(e)));
    return () => {
      alive = false;
    };
  }, [crossingId]);

  if (err) return <Notice>{err}</Notice>;
  if (!a) return <Spinner label="Loading crossing analytics..." />;

  const max = Math.max(1, ...a.closuresByHour);
  const hasData = a.closuresMonth > 0;
  const peakHour = a.closuresByHour.reduce((best, val, idx, arr) => (val > arr[best] ? idx : best), 0);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Closures today" value={a.closuresToday} />
        <Stat label="This week" value={a.closuresWeek} />
        <Stat label="Last 30 days" value={a.closuresMonth} />
        <Stat label="Delayed trains (30d)" value={a.delayedTrainsMonth} accent={a.delayedTrainsMonth > 0 ? 'text-wait-ink' : ''} />
        <Stat
          label="Avg real closure"
          value={`${a.avgActualDurationMins} min`}
          hint={`Planned ${a.avgEstimatedDurationMins} min`}
        />
        <Stat label="Minutes shut (7d)" value={`${a.totalClosedMinutesWeek}m`} />
        <Stat
          label="Vehicles held (est.)"
          value={a.estimatedVehiclesDelayedWeek.toLocaleString('en-IN')}
          hint="Based on 10 veh/min"
        />
        <Stat label="Subscribers" value={a.subscribers} hint="Commuters watching" />
      </div>

      {hasData ? (
        <div className="rounded-xl border border-line bg-subtle/30 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-navy" />
              <p className="text-sm font-semibold text-ink">Hourly closure distribution (30 days)</p>
            </div>
            <span className="rounded-md bg-white px-2.5 py-1 text-xs font-medium text-steel border border-line">
              {hoverHour !== null
                ? `${String(hoverHour).padStart(2, '0')}:00 — ${a.closuresByHour[hoverHour]} closures`
                : `Peak hour: ${String(peakHour).padStart(2, '0')}:00 (${a.closuresByHour[peakHour]} closures)`}
            </span>
          </div>
          <div className="flex h-32 items-end gap-1 pt-2" role="img" aria-label="Closures by hour of day">
            {a.closuresByHour.map((n, h) => {
              const isPeak = n > 0 && n === Math.max(...a.closuresByHour);
              return (
                <button
                  key={h}
                  type="button"
                  onMouseEnter={() => setHoverHour(h)}
                  onMouseLeave={() => setHoverHour(null)}
                  onFocus={() => setHoverHour(h)}
                  onBlur={() => setHoverHour(null)}
                  className="group flex h-full flex-1 flex-col justify-end focus:outline-none"
                  title={`${String(h).padStart(2, '0')}:00 — ${n} closures`}
                >
                  <div
                    className={`w-full rounded-t transition-all ${
                      isPeak ? 'bg-wait group-hover:bg-amber-500' : 'bg-navy/85 group-hover:bg-navy'
                    }`}
                    style={{ height: `${(n / max) * 100}%`, minHeight: n ? 4 : 2, opacity: n ? 1 : 0.15 }}
                  />
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between font-mono-num text-[11px] text-steel">
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>23:00</span>
          </div>
        </div>
      ) : (
        <Empty icon={Activity} title="No historical closures yet">
          Charts and hourly patterns populate automatically as gates close and reopen.
        </Empty>
      )}

      {a.recent.length > 0 && (
        <div>
          <p className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-ink">
            <Clock className="h-4 w-4 text-steel" />
            Recent closure log
          </p>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white text-sm">
            {a.recent.slice(0, 8).map((l) => {
              const src = SOURCE_LABELS[l.source] || SOURCE_LABELS.SCHEDULE;
              return (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
                  <span className="font-mono-num text-xs font-medium text-ink">{fmtDateTime(l.closedAt)}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-steel">
                      {l.openedAt ? `${l.durationMins} min closed` : 'Still closed'}
                    </span>
                    <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${src.cls}`}>{src.label}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
