import { useState } from 'react';
import { devApi } from '../services/streakApi';
import styles from './DevTimeTravel.module.css';

/**
 * DEV ONLY (rendered only by `vite dev`; compiled out of production builds).
 * Moves SERVER time forward so missed-day / timer scenarios can be demoed without waiting.
 * The backend also refuses to expose this route in production.
 */
export default function DevTimeTravel({ onChange }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  async function run(fn, label) {
    setBusy(true);
    try {
      const r = await fn();
      setNote(`${label} · server offset ${r.offsetHours}h`);
      await onChange();
    } catch {
      setNote('Dev route unavailable');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.bar}>
      <strong>DEV · server time</strong>
      {[1, 24, 48, 72].map((h) => (
        <button key={h} type="button" disabled={busy} onClick={() => run(() => devApi.timeTravel(h), `+${h}h`)}>
          +{h}h
        </button>
      ))}
      <button type="button" disabled={busy} onClick={() => run(devApi.timeReset, 'reset')}>
        reset
      </button>
      {note && <span>{note}</span>}
    </div>
  );
}
