import { useEffect, useState } from 'react';
import api, { errMsg } from '../lib/api';
import { subscribe } from '../lib/ws';

/** All crossings, kept current by the server's WebSocket pushes (no refresh needed). */
export default function useLiveCrossings() {
  const [crossings, setCrossings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    api.get('/crossings')
      .then((r) => alive && setCrossings(r.data))
      .catch((e) => alive && setError(errMsg(e)))
      .finally(() => alive && setLoading(false));

    const off = subscribe('/topic/crossings/all', (ev) =>
      setCrossings((prev) =>
        prev.map((c) =>
          c.id === ev.crossingId
            ? {
                ...c,
                status: ev.status,
                officialStatus: ev.officialStatus,
                statusSource: ev.source,
                crowdSupport: ev.support,
                statusNote: ev.note,
                autoMode: ev.autoMode,
                lastStatusChange: ev.lastStatusChange,
              }
            : c
        )
      )
    );
    return () => { alive = false; off(); };
  }, []);

  return { crossings, loading, error };
}
