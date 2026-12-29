import { AlertCircle, CheckCircle2, Info, Radio, Users, Wrench } from 'lucide-react';
import { STATUS } from '../lib/format';

export const inputCls =
  'w-full rounded-lg border border-line bg-white px-3.5 py-2 text-sm text-ink placeholder:text-muted transition-colors outline-none hover:border-line-strong focus:border-navy focus:ring-3 focus:ring-navy/10 disabled:bg-subtle disabled:text-steel';

export const selectCls =
  'rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink transition-colors outline-none hover:border-line-strong focus:border-navy focus:ring-3 focus:ring-navy/10 disabled:bg-subtle';

export function Panel({ title, subtitle, action, children, className = '', bodyClassName = 'p-5' }) {
  return (
    <section className={`rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(13,27,42,0.04)] ${className}`}>
      {(title || action) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="min-w-0">
            {title && <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-ink">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-steel">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

const tones = {
  navy: 'bg-navy text-white hover:bg-navy-soft shadow-xs',
  go: 'bg-go text-white hover:bg-[#0c874b] shadow-xs',
  wait: 'bg-wait text-white hover:bg-[#b45309] shadow-xs',
  stop: 'bg-stop text-white hover:bg-[#b91c1c] shadow-xs',
  steel: 'bg-slate-700 text-white hover:bg-slate-800 shadow-xs',
  ghost: 'border border-line bg-white text-ink hover:border-line-strong hover:bg-subtle/60',
  subtle: 'bg-subtle text-ink hover:bg-line/70',
};

export function Btn({ tone = 'navy', size = 'md', className = '', ...props }) {
  const sizes = {
    xs: 'px-2.5 py-1 text-xs rounded-md',
    sm: 'px-3 py-1.5 text-xs rounded-lg',
    md: 'px-4 py-2 text-sm rounded-lg',
    lg: 'px-5 py-3 text-sm rounded-xl',
  };
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 font-medium transition-all duration-150 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 ${sizes[size] || sizes.md} ${tones[tone] || tones.navy} ${className}`}
    />
  );
}

export function Spinner({ label = 'Loading live rail data...' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16" role="status" aria-label={label}>
      <div className="h-8 w-8 animate-spin rounded-full border-[2.5px] border-line border-t-navy" />
      <p className="text-xs font-medium text-steel">{label}</p>
    </div>
  );
}

export function Empty({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-subtle/40 px-6 py-10 text-center">
      {Icon && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-white text-steel shadow-xs">
          <Icon className="h-5 w-5" />
        </div>
      )}
      {title && <p className="font-display text-base font-semibold text-ink">{title}</p>}
      <p className="mt-1 max-w-md text-sm text-steel">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Notice({ tone = 'error', children, className = '' }) {
  const styles = {
    error: 'border-red-200 bg-red-50/90 text-red-900',
    ok: 'border-emerald-200 bg-emerald-50/90 text-emerald-900',
    warn: 'border-amber-200 bg-amber-50/90 text-amber-900',
    info: 'border-slate-200 bg-slate-50 text-slate-800',
  };
  const Icon = tone === 'ok' ? CheckCircle2 : tone === 'info' ? Info : AlertCircle;
  return (
    <div className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm ${styles[tone] || styles.error} ${className}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Railway signal lamp aspect. Only a closed gate pulses. */
export function Lamp({ status, size = 'h-2.5 w-2.5' }) {
  const s = STATUS[status] || STATUS.OPEN;
  return (
    <span
      className={`inline-block shrink-0 rounded-full ring-2 ring-white ${size} ${s.lamp} ${
        status === 'CLOSED' ? 'lamp-closed' : ''
      }`}
    />
  );
}

export function StatusBadge({ status, pill = false }) {
  const s = STATUS[status] || STATUS.OPEN;
  if (pill) {
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${s.pill}`}>
        <span className={`h-2 w-2 rounded-full ${s.lamp} ${status === 'CLOSED' ? 'lamp-closed' : ''}`} />
        {s.label}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 text-sm font-semibold">
      <Lamp status={status} />
      <span className={s.text}>{s.label}</span>
    </span>
  );
}

/** Where the displayed status originates when overridden from the timetable. */
export function SourceTag({ source }) {
  if (source === 'COMMUNITY') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
        <Users className="h-3 w-3" />
        Commuter report
      </span>
    );
  }
  if (source === 'OPERATOR') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
        <Wrench className="h-3 w-3" />
        Operator set
      </span>
    );
  }
  return null;
}

/** Signal-strength confidence meter for the Predictive Closure Engine. */
export function Confidence({ level }) {
  if (!level) return null;
  const upper = String(level).toUpperCase();
  const bars = upper === 'HIGH' ? 3 : upper === 'MEDIUM' ? 2 : 1;
  const tone =
    upper === 'HIGH'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : upper === 'MEDIUM'
        ? 'border-amber-200 bg-amber-50 text-amber-900'
        : 'border-slate-200 bg-slate-100 text-slate-600';
  const barColor = upper === 'HIGH' ? 'bg-emerald-600' : upper === 'MEDIUM' ? 'bg-amber-600' : 'bg-slate-500';
  return (
    <span className={`inline-flex whitespace-nowrap items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${tone}`}>
      <span className="inline-flex items-end gap-0.5" aria-hidden="true">
        {[1, 2, 3].map((b) => (
          <span
            key={b}
            className={`w-[3px] rounded-xs ${b <= bars ? barColor : 'bg-current/20'}`}
            style={{ height: `${5 + b * 2}px` }}
          />
        ))}
      </span>
      {upper.toLowerCase()} confidence
    </span>
  );
}

export function LiveIndicator({ connected }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
        connected
          ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200'
          : 'border-amber-400/30 bg-amber-500/15 text-amber-200'
      }`}
      title={connected ? 'STOMP WebSocket connected — updates arrive automatically' : 'Connecting to live stream...'}
    >
      <Radio className={`h-3 w-3 ${connected ? 'text-emerald-400' : 'text-amber-300'}`} />
      <span>{connected ? 'Live' : 'Syncing'}</span>
    </span>
  );
}
