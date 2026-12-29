import { useEffect, useState } from 'react';
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { ArrowLeftRight, CheckCircle2, Clock, Compass, GitFork, Layers, Navigation, RotateCcw, Route } from 'lucide-react';
import api, { errMsg } from '../lib/api';
import useLiveCrossings from '../hooks/useLiveCrossings';
import { Btn, Confidence, Empty, Notice, Panel, inputCls } from '../components/ui';
import { STATUS, fmtTime } from '../lib/format';

const DEPART = [
  [0, 'Now'],
  [10, '+10m'],
  [20, '+20m'],
  [30, '+30m'],
  [45, '+45m'],
  [60, '+1h'],
  [90, '+90m'],
];

function Clicks({ onPick }) {
  useMapEvents({ click: (e) => onPick([e.latlng.lat, e.latlng.lng]) });
  return null;
}

function FitBounds({ from, to, via }) {
  const map = useMap();
  useEffect(() => {
    if (from && to) {
      const pts = via ? [from, via, to] : [from, to];
      map.fitBounds(pts, { padding: [60, 60], maxZoom: 13 });
    } else if (from) {
      map.flyTo(from, 11, { duration: 0.5 });
    }
  }, [from, to, via, map]);
  return null;
}

function PlanTimeline({ plan }) {
  if (plan.impacts.length === 0) {
    return (
      <Empty icon={CheckCircle2} title="Zero gate delays">
        No crossings along this corridor affect your departure window.
      </Empty>
    );
  }
  return (
    <ul className="divide-y divide-line">
      {plan.impacts.map((i) => (
        <li key={i.crossingId} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono-num rounded bg-subtle px-1.5 py-0.5 text-[10px] font-semibold text-navy">
                {i.code}
              </span>
              <p className="truncate text-sm font-semibold text-ink">{i.name}</p>
            </div>
            <p className="mt-1 text-xs text-steel">
              ETA <span className="font-mono-num font-medium text-ink">{fmtTime(i.eta)}</span>
              {i.nextCloseTime && (
                <>
                  {' '}
                  · next est. closure <span className="font-mono-num">{fmtTime(i.nextCloseTime)}</span>
                </>
              )}
              <span className="ml-1.5 text-muted">({i.offRouteKm} km from line)</span>
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {i.source === 'REPORTED' && (
                <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                  Reported shut right now
                </span>
              )}
              {i.source === 'SCHEDULE' && <Confidence level={i.confidence} />}
            </div>
          </div>
          <span
            className={`font-mono-num shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
              i.waitMins > 0 ? 'bg-red-50 text-red-800 border border-red-200' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            }`}
          >
            {i.waitMins > 0 ? `Wait ${i.waitMins}m` : 'Clear'}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function RoutePlanner() {
  const { crossings } = useLiveCrossings();
  const [from, setFrom] = useState(null);
  const [to, setTo] = useState(null);
  const [via, setVia] = useState(null);
  const [mode, setMode] = useState('route');
  const [tileKey, setTileKey] = useState('clean');
  const [depart, setDepart] = useState(0);
  const [corridorKm, setCorridorKm] = useState(1.5);
  const [speedKmph, setSpeedKmph] = useState(30);
  const [direct, setDirect] = useState(null);
  const [detour, setDetour] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function reset() {
    setFrom(null);
    setTo(null);
    setVia(null);
    setDirect(null);
    setDetour(null);
    setMode('route');
    setError('');
  }

  function swap() {
    if (!from || !to) return;
    setFrom(to);
    setTo(from);
    setDirect(null);
    setDetour(null);
  }

  function pick(pt) {
    setError('');
    if (mode === 'via') {
      setVia(pt);
      setDetour(null);
      setMode('route');
      return;
    }
    setDirect(null);
    setDetour(null);
    setVia(null);
    if (!from || (from && to)) {
      setFrom(pt);
      setTo(null);
    } else {
      setTo(pt);
    }
  }

  function useMyLocation() {
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        reset();
        setFrom([p.coords.latitude, p.coords.longitude]);
      },
      () => setError('Location permission was denied.')
    );
  }

  function applyQuickPair(cA, cB) {
    if (!cA || !cB) return;
    reset();
    // Offset slightly around the crossings so the line clearly passes through them
    setFrom([cA.latitude + 0.015, cA.longitude - 0.015]);
    setTo([cB.latitude - 0.015, cB.longitude + 0.015]);
  }

  const call = async (withVia) => {
    const body = {
      fromLat: from[0],
      fromLng: from[1],
      toLat: to[0],
      toLng: to[1],
      departInMins: Number(depart),
      corridorKm: Number(corridorKm),
      speedKmph: Number(speedKmph),
    };
    if (withVia && via) {
      body.viaLat = via[0];
      body.viaLng = via[1];
    }
    return (await api.post('/route/estimate', body)).data;
  };

  async function run(fn) {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const checkDirect = () => run(async () => { setDirect(await call(false)); setDetour(null); });
  const checkDetour = () => run(async () => { setDetour(await call(true)); });

  const stepText = !from
    ? 'Click anywhere on the map to set Start'
    : !to
      ? 'Click anywhere on the map to set Destination'
      : mode === 'via'
        ? 'Click the map to drop your Detour waypoint'
        : 'Route pinned — run delay estimate';

  const ncrPair = crossings.length >= 2 ? [crossings.find((c) => c.code === 'NDA-18') || crossings[0], crossings.find((c) => c.code === 'GGN-GC') || crossings[1]] : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-num text-[11px] font-semibold uppercase tracking-widest text-steel">
            Corridor delay estimator
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Route planner
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-steel">
            Pin a start and destination to see which level crossings lie along your corridor, your predicted ETA at each
            gate, and whether leaving earlier or taking a detour saves time.
          </p>
        </div>
        {ncrPair && (
          <Btn tone="ghost" size="sm" onClick={() => applyQuickPair(ncrPair[0], ncrPair[1])}>
            <Compass className="h-3.5 w-3.5" />
            Sample corridor ({ncrPair[0].city} &rarr; {ncrPair[1].city})
          </Btn>
        )}
      </div>

      {/* Interactive split planner */}
      <div className="grid items-start gap-5 lg:grid-cols-[360px_1fr]">
        {/* Controls panel */}
        <Panel title="Trip setup" subtitle={stepText}>
          <div className="space-y-4">
            {/* Coordinates summary */}
            <div className="space-y-2 rounded-xl border border-line bg-subtle/40 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-steel">Start (A)</span>
                <span className="font-mono-num text-ink">
                  {from ? `${from[0].toFixed(4)}, ${from[1].toFixed(4)}` : 'Not selected'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-line pt-2">
                <span className="font-semibold text-steel">Destination (B)</span>
                <span className="font-mono-num text-ink">
                  {to ? `${to[0].toFixed(4)}, ${to[1].toFixed(4)}` : 'Not selected'}
                </span>
              </div>
              {via && (
                <div className="flex items-center justify-between gap-2 border-t border-line pt-2">
                  <span className="font-semibold text-wait-ink">Detour point</span>
                  <span className="font-mono-num text-ink">
                    {via[0].toFixed(4)}, {via[1].toFixed(4)}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Btn tone="ghost" size="sm" onClick={useMyLocation} className="flex-1">
                <Navigation className="h-3.5 w-3.5" />
                My location
              </Btn>
              <Btn tone="ghost" size="sm" onClick={swap} disabled={!from || !to}>
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Swap
              </Btn>
              <Btn tone="ghost" size="sm" onClick={reset}>
                <RotateCcw className="h-3.5 w-3.5" />
                Clear
              </Btn>
            </div>

            {/* Departure pills */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">Departure time</label>
              <div className="grid grid-cols-4 gap-1.5">
                {DEPART.map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setDepart(m);
                      setDirect(null);
                      setDetour(null);
                    }}
                    className={`font-mono-num rounded-lg border py-1.5 text-xs font-semibold transition-colors ${
                      Number(depart) === m
                        ? 'border-navy bg-navy text-white'
                        : 'border-line bg-white text-ink hover:border-line-strong'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Corridor & speed assumptions */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-steel" htmlFor="corridorKm">
                  Corridor width (km)
                </label>
                <input
                  id="corridorKm"
                  type="number"
                  min="0.5"
                  max="10"
                  step="0.5"
                  className={inputCls}
                  value={corridorKm}
                  onChange={(e) => setCorridorKm(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-steel" htmlFor="speedKmph">
                  Avg speed (km/h)
                </label>
                <input
                  id="speedKmph"
                  type="number"
                  min="10"
                  max="100"
                  step="5"
                  className={inputCls}
                  value={speedKmph}
                  onChange={(e) => setSpeedKmph(e.target.value)}
                />
              </div>
            </div>

            <Btn className="w-full" disabled={!from || !to || busy} onClick={checkDirect}>
              <Route className="h-4 w-4" />
              {busy ? 'Calculating corridor...' : 'Check route delays'}
            </Btn>
          </div>
        </Panel>

        {/* Map */}
        <div
          className={`relative overflow-hidden rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(13,27,42,0.04)] ${
            tileKey === 'clean' ? 'map-clean' : ''
          }`}
        >
          <MapContainer
            center={[26.8, 78.9]}
            zoom={5}
            className={`h-[440px] w-full ${mode === 'via' ? 'cursor-crosshair' : ''}`}
          >
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <Clicks onPick={pick} />
            <FitBounds from={from} to={to} via={via} />
            {crossings.map((c) => (
              <CircleMarker
                key={c.id}
                center={[c.latitude, c.longitude]}
                radius={7}
                pathOptions={{
                  color: '#ffffff',
                  weight: 1.5,
                  fillColor: STATUS[c.status]?.color || '#0f9d58',
                  fillOpacity: 0.9,
                }}
              >
                <Tooltip>
                  <span className="font-mono-num font-semibold">{c.code}</span> · {c.name}
                </Tooltip>
              </CircleMarker>
            ))}
            {from && (
              <CircleMarker
                center={from}
                radius={9}
                pathOptions={{ color: '#0d1b2a', fillColor: '#ffffff', fillOpacity: 1, weight: 3 }}
              >
                <Tooltip permanent direction="top" offset={[0, -8]}>
                  Start
                </Tooltip>
              </CircleMarker>
            )}
            {to && (
              <CircleMarker
                center={to}
                radius={9}
                pathOptions={{ color: '#0d1b2a', fillColor: '#0d1b2a', fillOpacity: 1, weight: 3 }}
              >
                <Tooltip permanent direction="bottom" offset={[0, 8]}>
                  Destination
                </Tooltip>
              </CircleMarker>
            )}
            {via && (
              <CircleMarker
                center={via}
                radius={8}
                pathOptions={{ color: '#92400e', fillColor: '#d97706', fillOpacity: 1, weight: 3 }}
              >
                <Tooltip permanent direction="right" offset={[8, 0]}>
                  Detour
                </Tooltip>
              </CircleMarker>
            )}
            {from && to && <Polyline positions={[from, to]} pathOptions={{ color: '#0d1b2a', weight: 3, dashArray: '6 8' }} />}
            {from && to && via && <Polyline positions={[from, via, to]} pathOptions={{ color: '#d97706', weight: 4 }} />}
          </MapContainer>

          <div className="pointer-events-auto absolute right-3 top-3 z-[400] flex items-center gap-1 rounded-lg border border-line bg-white/95 p-1 shadow-sm backdrop-blur-xs">
            <Layers className="ml-1.5 h-3.5 w-3.5 text-steel" />
            {[
              ['clean', 'Clean'],
              ['street', 'Street'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTileKey(key)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  tileKey === key ? 'bg-navy text-white' : 'text-steel hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && <Notice>{error}</Notice>}

      {direct && (
        <div className="space-y-5">
          {/* Verdict Banner */}
          <section className="rounded-2xl bg-navy p-6 text-white shadow-md">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="max-w-2xl">
                <p className="font-mono-num text-[11px] font-semibold uppercase tracking-widest text-amber-300">
                  Route intelligence verdict
                </p>
                <p className="mt-1 font-display text-2xl font-bold leading-snug sm:text-3xl">{direct.advice}</p>
              </div>
              <dl className="grid grid-cols-3 gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5 text-center">
                <div>
                  <dt className="text-[11px] text-white/60">Distance</dt>
                  <dd className="font-mono-num mt-0.5 text-lg font-bold">{direct.distanceKm} km</dd>
                </div>
                <div className="border-x border-white/10 px-3">
                  <dt className="text-[11px] text-white/60">Drive time</dt>
                  <dd className="font-mono-num mt-0.5 text-lg font-bold">{direct.travelMins}m</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-white/60">Crossings</dt>
                  <dd className="font-mono-num mt-0.5 text-lg font-bold">{direct.crossingCount}</dd>
                </div>
              </dl>
            </div>
          </section>

          <div className="grid gap-5 md:grid-cols-2">
            <Panel
              title={`Planned departure (${direct.planned.leaveInMins === 0 ? 'Now' : `in ${direct.planned.leaveInMins}m`})`}
              subtitle={`Estimated gate delay: ${direct.planned.totalDelayMins} min · Total trip ${direct.plannedTotalMins} min`}
            >
              <PlanTimeline plan={direct.planned} />
            </Panel>

            <Panel
              title={
                direct.best.leaveInMins === direct.planned.leaveInMins
                  ? 'Optimal departure window'
                  : `Recommended: leave ${direct.best.leaveInMins === 0 ? 'now' : `in ${direct.best.leaveInMins} min`}`
              }
              subtitle={`Estimated gate delay: ${direct.best.totalDelayMins} min · Total trip ${direct.bestTotalMins} min`}
            >
              <PlanTimeline plan={direct.best} />
            </Panel>
          </div>

          <Panel
            title="Detour comparison"
            subtitle="Test an alternate road waypoint to see if bypassing a closed crossing saves overall travel time"
            action={
              !via ? (
                <Btn tone="ghost" size="sm" onClick={() => setMode('via')} disabled={mode === 'via'}>
                  <GitFork className="h-3.5 w-3.5" />
                  {mode === 'via' ? 'Click map to place detour...' : 'Place detour point'}
                </Btn>
              ) : (
                <div className="flex gap-2">
                  <Btn tone="ghost" size="sm" onClick={() => setMode('via')}>
                    Move detour
                  </Btn>
                  <Btn size="sm" disabled={busy} onClick={checkDetour}>
                    {busy ? 'Comparing...' : 'Compare detour'}
                  </Btn>
                </div>
              )
            }
          >
            {!detour ? (
              <p className="text-sm text-steel">
                Click <b className="text-ink">Place detour point</b>, drop a marker on an alternate road on the map, then
                compare total driving + gate waiting time side-by-side.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[32rem] text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-[11px] font-semibold uppercase tracking-wider text-steel">
                        <th className="pb-2.5">Route</th>
                        <th className="pb-2.5">Driving</th>
                        <th className="pb-2.5">Crossings</th>
                        <th className="pb-2.5">Gate delay</th>
                        <th className="pb-2.5">Planned total</th>
                        <th className="pb-2.5">Best departure total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {[
                        ['Direct route', direct],
                        ['Via detour', detour],
                      ].map(([label, r]) => (
                        <tr key={label}>
                          <td className="py-3 font-semibold text-ink">{label}</td>
                          <td className="font-mono-num py-3">{r.travelMins} min</td>
                          <td className="font-mono-num py-3">{r.crossingCount}</td>
                          <td className="font-mono-num py-3">{r.planned.totalDelayMins} min</td>
                          <td className="font-mono-num py-3 font-medium">{r.plannedTotalMins} min</td>
                          <td className="font-mono-num py-3 font-bold text-navy">{r.bestTotalMins} min</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-line bg-subtle/50 px-4 py-3 font-display text-lg font-semibold text-ink">
                  <Clock className="h-5 w-5 text-navy" />
                  {detour.bestTotalMins < direct.bestTotalMins
                    ? `Detour saves about ${direct.bestTotalMins - detour.bestTotalMins} min overall.`
                    : detour.bestTotalMins > direct.bestTotalMins
                      ? `Stay on the direct route — the detour adds about ${detour.bestTotalMins - direct.bestTotalMins} min.`
                      : 'Both options take roughly the same total time.'}
                </div>
              </div>
            )}
          </Panel>

          <p className="text-xs text-steel">
            Note: Route distances use straight-line segments and assumed average speed ({speedKmph} km/h). Treat estimates
            as planning guidance rather than turn-by-turn navigation.
          </p>
        </div>
      )}
    </div>
  );
}
