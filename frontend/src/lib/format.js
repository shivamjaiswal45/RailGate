// Gate status visual tokens mirroring railway signal aspects.
export const STATUS = {
  OPEN: {
    label: 'Open',
    short: 'CLEAR',
    lamp: 'bg-go',
    text: 'text-go-ink',
    pill: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    accent: 'border-l-go',
    color: '#0f9d58',
  },
  CLOSING_SOON: {
    label: 'Closing soon',
    short: 'CAUTION',
    lamp: 'bg-wait',
    text: 'text-wait-ink',
    pill: 'bg-amber-50 text-amber-900 border-amber-200',
    accent: 'border-l-wait',
    color: '#d97706',
  },
  CLOSED: {
    label: 'Closed',
    short: 'STOP',
    lamp: 'bg-stop',
    text: 'text-stop-ink',
    pill: 'bg-red-50 text-red-800 border-red-200',
    accent: 'border-l-stop',
    color: '#dc2626',
  },
  MAINTENANCE: {
    label: 'Maintenance',
    short: 'MAINT',
    lamp: 'bg-slate-400',
    text: 'text-slate-700',
    pill: 'bg-slate-100 text-slate-700 border-slate-200',
    accent: 'border-l-slate-400',
    color: '#64748b',
  },
};

// The server sends Indian Standard Time without a zone. Pin it to +05:30 so every browser agrees.
export const parseIST = (s) => (s ? new Date(s.replace(/\.\d+/, '') + '+05:30') : null);

const asDate = (v) => (typeof v === 'string' ? parseIST(v) : v);

export const fmtTime = (v) => {
  const d = asDate(v);
  return d
    ? d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' })
    : '—';
};

export const fmtDateTime = (v) => {
  const d = asDate(v);
  return d
    ? d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata',
      })
    : '—';
};

export const timeAgo = (v) => {
  const d = asDate(v);
  if (!d) return '';
  const m = Math.round((Date.now() - d.getTime()) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
};

export const minsUntil = (v) => {
  const d = asDate(v);
  return d ? Math.round((d.getTime() - Date.now()) / 60000) : 0;
};

export const todayIST = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
