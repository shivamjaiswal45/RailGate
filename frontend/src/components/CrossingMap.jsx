import { useEffect, useState } from 'react';
import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { Layers } from 'lucide-react';
import { Link } from 'react-router-dom';
import { STATUS } from '../lib/format';

function Fly({ focus }) {
  const map = useMap();
  useEffect(() => {
    if (focus) map.flyTo(focus, 12, { duration: 0.7 });
  }, [focus, map]);
  return null;
}

const MODES = {
  clean: { label: 'Clean', cls: 'map-clean' },
  street: { label: 'Street', cls: '' },
};

export default function CrossingMap({ crossings, focus, className = 'h-[430px]' }) {
  const [tileKey, setTileKey] = useState('clean');

  return (
    <div className={`relative overflow-hidden rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(13,27,42,0.04)] ${MODES[tileKey].cls}`}>
      <MapContainer center={[22.8, 79.2]} zoom={5} scrollWheelZoom className={`${className} w-full`}>
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Fly focus={focus} />
        {crossings.map((c) => {
          const s = STATUS[c.status] || STATUS.OPEN;
          const isClosed = c.status === 'CLOSED';
          return (
            <CircleMarker
              key={c.id}
              center={[c.latitude, c.longitude]}
              radius={isClosed ? 10 : 8}
              pathOptions={{
                color: '#ffffff',
                weight: 2,
                fillColor: s.color,
                fillOpacity: 0.95,
              }}
            >
              <Tooltip direction="top" offset={[0, -6]}>
                <div className="text-xs">
                  <span className="font-mono-num font-semibold">{c.code}</span> · {c.name} ({s.label})
                </div>
              </Tooltip>
              <Popup>
                <div className="min-w-[190px] space-y-1.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num rounded bg-subtle px-1.5 py-0.5 text-[11px] font-semibold text-navy">
                      {c.code}
                    </span>
                    <span className="text-xs font-semibold" style={{ color: s.color }}>
                      {s.label}
                    </span>
                  </div>
                  <p className="font-display text-sm font-semibold leading-snug text-ink">{c.name}</p>
                  <p className="text-xs text-steel">
                    {c.city}, {c.state} · avg {c.avgClosureDurationMins} min closure
                  </p>
                  <Link
                    to={`/crossings/${c.id}`}
                    className="inline-block pt-1 text-xs font-semibold text-navy hover:underline"
                  >
                    Open crossing &rarr;
                  </Link>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>

      {/* Map style switcher */}
      <div className="pointer-events-auto absolute right-3 top-3 z-[400] flex items-center gap-1 rounded-lg border border-line bg-white/95 p-1 shadow-sm backdrop-blur-xs">
        <Layers className="ml-1.5 h-3.5 w-3.5 text-steel" />
        {Object.entries(MODES).map(([key, m]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTileKey(key)}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
              tileKey === key ? 'bg-navy text-white' : 'text-steel hover:text-ink'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Signal legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] hidden flex-wrap items-center gap-3 rounded-lg border border-line bg-white/95 px-3 py-1.5 text-[11px] font-medium text-ink shadow-sm backdrop-blur-xs sm:flex">
        {['OPEN', 'CLOSING_SOON', 'CLOSED', 'MAINTENANCE'].map((k) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: STATUS[k].color }} />
            {STATUS[k].label}
          </span>
        ))}
      </div>
    </div>
  );
}
