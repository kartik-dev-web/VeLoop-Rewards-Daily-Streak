import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { streakApi } from '../services/streakApi';
import { errorMessage } from '../utils/errorMessage';
import { formatDate } from '../utils/format';
import styles from './HistoryModal.module.css';

/** "Streak Calendar": the user's claim history, straight from the backend. */
export default function HistoryModal({ onClose }) {
  const [state, setState] = useState({ loading: true, items: [], error: '' });

  useEffect(() => {
    let alive = true;
    streakApi
      .getHistory(1)
      .then((d) => alive && setState({ loading: false, items: d.items, error: '' }))
      .catch((e) => alive && setState({ loading: false, items: [], error: errorMessage(e) }));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-label="Streak history">
        <div className={`${styles.head} d-flex align-items-center justify-content-between`}>
          <h2>Streak History</h2>
          <button type="button" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {state.loading && <p className={styles.note}>Loading...</p>}
        {state.error && <p className={styles.note}>{state.error}</p>}
        {!state.loading && !state.error && state.items.length === 0 && (
          <p className={styles.note}>No claims yet. Claim your first reward today!</p>
        )}

        <ul className={styles.list}>
          {state.items.map((c) => (
            <li key={c.claimId}>
              <span className={styles.day}>Day {c.day}</span>
              <span className={styles.reward}>
                {c.reward.currency === 'INR' ? `₹${c.reward.amount} Gift Card` : `+${c.reward.amount} VEs`}
              </span>
              <time className={styles.time}>{formatDate(c.claimedAt)}</time>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
