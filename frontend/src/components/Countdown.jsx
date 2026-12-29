import { useEffect, useState } from 'react';
import { parseIST } from '../lib/format';

/** Ticking tabular mm:ss (or h:mm:ss) until a server IST timestamp. */
export default function Countdown({ to, className = '' }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const target = parseIST(to);
  if (!target) return null;
  const secs = Math.max(0, Math.round((target.getTime() - now) / 1000));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return (
    <span className={`font-mono-num ${className}`}>
      {h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`}
    </span>
  );
}
