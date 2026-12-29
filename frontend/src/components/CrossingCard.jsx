import { ArrowUpRight, Clock, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { STATUS, timeAgo } from '../lib/format';
import { SourceTag, StatusBadge } from './ui';

export default function CrossingCard({ crossing: c, nextSchedule, onFocus }) {
  const s = STATUS[c.status] || STATUS.OPEN;

  return (
    <div
      className={`group relative flex flex-col justify-between rounded-xl border border-line border-l-4 ${s.accent} bg-surface p-4 shadow-[0_1px_2px_rgba(13,27,42,0.04)] transition-all duration-150 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-md`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono-num rounded bg-subtle px-1.5 py-0.5 text-[11px] font-semibold text-navy">
                {c.code}
              </span>
              {c.highway && (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-steel">
                  {c.highway}
                </span>
              )}
            </div>
            <Link
              to={`/crossings/${c.id}`}
              className="mt-1.5 block font-display text-lg font-semibold leading-snug text-ink group-hover:text-navy"
            >
              {c.name}
            </Link>
          </div>
          <Link
            to={`/crossings/${c.id}`}
            aria-label={`Open ${c.name}`}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line text-steel transition-colors group-hover:border-navy group-hover:bg-navy group-hover:text-white"
          >
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <p className="mt-1 flex items-center gap-1 text-xs text-steel">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-muted" />
          <span className="truncate">
            {c.city}, {c.state}
          </span>
        </p>

        {c.statusNote && (
          <p className="mt-2.5 rounded-lg bg-subtle/80 px-2.5 py-1.5 text-xs text-ink/90 line-clamp-2">
            {c.statusNote}
          </p>
        )}

        {nextSchedule && (
          <p className="mt-2.5 flex items-center gap-1.5 text-xs text-steel">
            <Clock className="h-3.5 w-3.5 shrink-0 text-wait" />
            <span className="truncate">
              Next train <span className="font-mono-num font-medium text-ink">{nextSchedule.trainNumber}</span>
              {nextSchedule.delayMins > 0 ? ` (+${nextSchedule.delayMins}m)` : ''}
            </span>
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={c.status} pill />
          <SourceTag source={c.statusSource} />
        </div>
        <div className="flex items-center gap-2 text-[11px] text-muted">
          {onFocus && (
            <button
              type="button"
              onClick={() => onFocus(c)}
              className="font-medium text-navy/80 hover:text-navy hover:underline"
            >
              Locate
            </button>
          )}
          <span className="font-mono-num">{timeAgo(c.lastStatusChange)}</span>
        </div>
      </div>
    </div>
  );
}
