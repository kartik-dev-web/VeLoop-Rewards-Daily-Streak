import { RotateCcw } from 'lucide-react';
import styles from './ResetBanner.module.css';

/** Shown when the BACKEND reports the streak was reset (streak.wasReset). */
export default function ResetBanner({ missedDay }) {
  return (
    <div className={styles.banner} role="status">
      <RotateCcw size={18} strokeWidth={2.2} className={styles.icon} />
      <div>
        <strong>Your streak has been reset. Start again from Day 1.</strong>
        {missedDay ? <span> Day {missedDay} was missed.</span> : null}
      </div>
    </div>
  );
}
