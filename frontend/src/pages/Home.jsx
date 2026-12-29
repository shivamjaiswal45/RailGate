import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Compass,
  LayoutGrid,
  Map as MapIcon,
  Navigation,
  Search,
  Sparkles,
  TrainFront,
  X,
} from 'lucide-react';
import useLiveCrossings from '../hooks/useLiveCrossings';
import CrossingMap from '../components/CrossingMap';
import CrossingCard from '../components/CrossingCard';
import { Btn, Confidence, Empty, Notice, Spinner, inputCls, selectCls } from '../components/ui';
import api from '../lib/api';
import { STATUS, fmtTime, minsUntil } from '../lib/format';

const FILTERS = ['ALL', 'CLOSED', 'CLOSING_SOON', 'OPEN', 'MAINTENANCE'];
const STATUS_PRIORITY = { CLOSED: 0, CLOSING_SOON: 1, OPEN: 2, MAINTENANCE: 3 };

export default function Home() {
  const { crossings, loading, error } = useLiveCrossings();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('ALL');
  const [stateF, setStateF] = useState('ALL');
  const [sortBy, setSortBy] = useState('urgency');
  const [viewMode, setViewMode] = useState('split'); // 'split' | 'grid' | 'map'
  const [nearby, setNearby] = useState(null);
  const [focus, setFocus] = useState(null);
  const [geoMsg, setGeoMsg] = useState('');
  const [board, setBoard] = useState([]);
  const [, setTick] = useState(0);

  const loadBoard = useCallback(() => {
    api
      .get('/schedules')
      .then((r) => setBoard(r.data))
      .catch(() => {});
    setTick((t) => t + 1);
  }, []);

  useEffect(() => {
    loadBoard();
    const t = setInterval(loadBoard, 30000);
    return () => clearInterval(t);
  }, [loadBoard]);

  const nextUp = useMemo(
    () =>
      board
        .filter((s) => s.status === 'UPCOMING' || s.status === 'ACTIVE')
        .sort((a, b) => a.estimatedCloseTime.localeCompare(b.estimatedCloseTime))
        .slice(0, 6),
    [board]
  );

  const nextByCrossing = useMemo(() => {
    const map = new Map();
    board
      .filter((s) => s.status === 'UPCOMING' || s.status === 'ACTIVE')
      .sort((a, b) => a.estimatedCloseTime.localeCompare(b.estimatedCloseTime))
      .forEach((s) => {
        if (!map.has(s.crossingId)) map.set(s.crossingId, s);
      });
    return map;
  }, [board]);

  const states = useMemo(() => [...new Set(crossings.map((c) => c.state))].sort(), [crossings]);

  const counts = useMemo(() => {
    const m = { OPEN: 0, CLOSING_SOON: 0, CLOSED: 0, MAINTENANCE: 0 };
    crossings.forEach((c) => {
      m[c.status] = (m[c.status] || 0) + 1;
    });
    return m;
  }, [crossings]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = crossings.filter(
      (c) =>
        (status === 'ALL' || c.status === status) &&
        (stateF === 'ALL' || c.state === stateF) &&
        (!nearby || nearby.has(c.id)) &&
        (!needle || `${c.name} ${c.code} ${c.city} ${c.highway || ''}`.toLowerCase().includes(needle))
    );
    return [...list].sort((a, b) => {
      if (sortBy === 'urgency') {
        const diff = (STATUS_PRIORITY[a.status] ?? 9) - (STATUS_PRIORITY[b.status] ?? 9);
        if (diff !== 0) return diff;
      } else if (sortBy === 'duration') {
        return b.avgClosureDurationMins - a.avgClosureDurationMins;
      }
      return a.name.localeCompare(b.name);
    });
  }, [crossings, status, stateF, nearby, q, sortBy]);

  function findNearby() {
    setGeoMsg('');
    if (!navigator.geolocation) {
      setGeoMsg('Your browser does not support geolocation.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const r = await api.get('/crossings/nearby', { params: { lat: latitude, lng: longitude, radiusKm: 10 } });
        setNearby(new Set(r.data.map((c) => c.id)));
        setFocus([latitude, longitude]);
        if (r.data.length === 0) setGeoMsg('No registered crossings within 10 km of your location.');
      },
      () => setGeoMsg('Location permission was denied.')
    );
  }

  if (loading) return <Spinner label="Connecting to crossing telemetry..." />;

  return (
    <div className="space-y-6">
      {/* Top command header & live departure board */}
      <section className="grid gap-5 lg:grid-cols-[1.05fr_1.35fr]">
        {/* Network overview card */}
        <div className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-6 shadow-[0_1px_2px_rgba(13,27,42,0.04)]">
          <div>
            <p className="font-mono-num text-[11px] font-semibold uppercase tracking-widest text-steel">
              Live corridor telemetry
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Railway level crossings, predicted before you arrive.
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-steel">
              Combines train timetables, live delay shifts, crossing history, and verified commuter reports over real-time
              WebSocket updates.
            </p>
          </div>

          <div className="mt-6 space-y-4">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[
                ['OPEN', 'Clear'],
                ['CLOSING_SOON', 'Closing'],
                ['CLOSED', 'Closed'],
                ['MAINTENANCE', 'Maint.'],
              ].map(([key, label]) => {
                const s = STATUS[key];
                const active = status === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatus(active ? 'ALL' : key)}
                    className={`rounded-xl border px-3 py-2.5 text-left transition-all ${
                      active ? 'border-navy bg-navy text-white shadow-sm' : 'border-line bg-subtle/40 hover:border-line-strong'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`h-2 w-2 rounded-full ${s.lamp}`} />
                      <span className={`font-mono-num text-xl font-bold ${active ? 'text-white' : 'text-ink'}`}>
                        {counts[key] || 0}
                      </span>
                    </div>
                    <p className={`mt-1 text-xs font-medium ${active ? 'text-white/80' : 'text-steel'}`}>{label}</p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                to="/route"
                className="inline-flex items-center gap-2 rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-navy-soft"
              >
                <Compass className="h-4 w-4" />
                Estimate route delay
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Btn tone="ghost" onClick={nearby ? () => { setNearby(null); setFocus(null); setGeoMsg(''); } : findNearby}>
                <Navigation className="h-4 w-4" />
                {nearby ? 'Show all crossings' : 'Crossings near me'}
              </Btn>
            </div>
          </div>
        </div>

        {/* Departure board: upcoming estimated closures */}
        <div className="flex flex-col overflow-hidden rounded-2xl bg-navy text-white shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <TrainFront className="h-4 w-4 text-amber-400" />
              <h2 className="font-display text-base font-semibold tracking-tight">Next estimated gate closures</h2>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-white/75">
              <Sparkles className="h-3 w-3 text-amber-300" />
              Predictive engine
            </span>
          </div>

          {nextUp.length === 0 ? (
            <div className="flex flex-1 items-center justify-center px-6 py-12 text-sm text-white/65">
              No further train passes scheduled for today.
            </div>
          ) : (
            <ul className="divide-y divide-white/10">
              {nextUp.map((s) => {
                const active = s.status === 'ACTIVE';
                const m = minsUntil(s.estimatedCloseTime);
                return (
                  <li key={s.id}>
                    <Link
                      to={`/crossings/${s.crossingId}`}
                      className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 px-5 py-3 transition-colors hover:bg-white/6"
                    >
                      <div>
                        <span className="font-mono-num block text-base font-semibold text-amber-300">
                          {fmtTime(s.estimatedCloseTime)}
                        </span>
                        <span className="font-mono-num text-[11px] text-white/50">
                          ~{s.predictedDurationMins}m shut
                        </span>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-medium text-white">{s.crossingName}</span>
                          <span className="hidden rounded bg-white/10 px-1.5 py-0.5 font-mono-num text-[10px] text-white/75 sm:inline">
                            {s.crossingCode}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-white/60">
                          <span className="font-mono-num">{s.trainNumber}</span> {s.trainName}
                          {s.delayMins > 0 && (
                            <span className="ml-2 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                              +{s.delayMins}m late
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="text-right">
                        {active ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/20 px-2.5 py-1 text-xs font-semibold text-red-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                            Opens {fmtTime(s.estimatedOpenTime)}
                          </span>
                        ) : (
                          <span className="font-mono-num text-xs font-medium text-white/85">
                            {m <= 0 ? 'Closing now' : `in ${m} min`}
                          </span>
                        )}
                        <div className="mt-1 hidden sm:block">
                          <Confidence level={s.confidence} />
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-auto border-t border-white/10 bg-white/5 px-5 py-2 text-[11px] text-white/55">
            Estimates calculated from timetable, train delay history &amp; hourly crossing closure patterns — not live railway interlocking.
          </div>
        </div>
      </section>

      {error && <Notice>{error}</Notice>}
      {geoMsg && <Notice tone="info">{geoMsg}</Notice>}

      {/* Filter & View Bar */}
      <section className="rounded-xl border border-line bg-surface p-3.5 shadow-[0_1px_2px_rgba(13,27,42,0.04)]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTERS.map((f) => {
              const active = status === f;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setStatus(f)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active ? 'bg-navy text-white' : 'bg-subtle/60 text-steel hover:bg-subtle hover:text-ink'
                  }`}
                >
                  {f !== 'ALL' && <span className={`h-2 w-2 rounded-full ${STATUS[f].lamp}`} />}
                  <span>{f === 'ALL' ? 'All' : STATUS[f].label}</span>
                  <span className={`font-mono-num ${active ? 'text-white/75' : 'text-muted'}`}>
                    {f === 'ALL' ? crossings.length : counts[f] || 0}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[210px] flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                className={`${inputCls} pl-9 pr-8`}
                placeholder="Search crossing, code, city..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              {q && (
                <button
                  type="button"
                  onClick={() => setQ('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <select className={selectCls} value={stateF} onChange={(e) => setStateF(e.target.value)} aria-label="Filter by state">
              <option value="ALL">All states</option>
              {states.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>

            <select className={selectCls} value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort crossings">
              <option value="urgency">Sort: Urgent first</option>
              <option value="name">Sort: Name A–Z</option>
              <option value="duration">Sort: Longest wait</option>
            </select>

            <div className="hidden items-center rounded-lg border border-line bg-subtle/50 p-0.5 sm:inline-flex" role="group" aria-label="Layout mode">
              {[
                ['split', 'Split', MapIcon],
                ['grid', 'Grid', LayoutGrid],
                ['map', 'Map', Compass],
              ].map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setViewMode(key)}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    viewMode === key ? 'bg-white text-ink shadow-xs' : 'text-steel hover:text-ink'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area: Split / Map / Grid */}
      {filtered.length === 0 ? (
        <Empty
          icon={Search}
          title="No crossings match these filters"
          action={
            <Btn
              tone="ghost"
              onClick={() => {
                setQ('');
                setStatus('ALL');
                setStateF('ALL');
                setNearby(null);
                setFocus(null);
              }}
            >
              Reset all filters
            </Btn>
          }
        >
          Try clearing the search query or switching back to all states and gate statuses.
        </Empty>
      ) : viewMode === 'map' ? (
        <CrossingMap crossings={filtered} focus={focus} className="h-[560px]" />
      ) : viewMode === 'grid' ? (
        <div className="space-y-5">
          <CrossingMap crossings={filtered} focus={focus} className="h-[360px]" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((c) => (
              <CrossingCard
                key={c.id}
                crossing={c}
                nextSchedule={nextByCrossing.get(c.id)}
                onFocus={(item) => setFocus([item.latitude, item.longitude])}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[1.2fr_0.95fr]">
          <div className="grid gap-3.5 sm:grid-cols-2">
            {filtered.map((c) => (
              <CrossingCard
                key={c.id}
                crossing={c}
                nextSchedule={nextByCrossing.get(c.id)}
                onFocus={(item) => setFocus([item.latitude, item.longitude])}
              />
            ))}
          </div>
          <div className="lg:sticky lg:top-20">
            <CrossingMap crossings={filtered} focus={focus} className="h-[480px] lg:h-[580px]" />
            <p className="mt-2 flex items-center gap-1.5 text-xs text-steel">
              <Clock className="h-3.5 w-3.5" />
              Click any marker to preview gate status or click &ldquo;Locate&rdquo; on a crossing card to zoom directly in.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
