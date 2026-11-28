import { CalendarRange, SquareCheckBig, Star } from 'lucide-react';
import styles from './StreakStats.module.css';

/**
 * Three tiles: Total Rewards / Checked In / Next Reward. All values come from `stats`.
 * Laid out with the Bootstrap grid (row + col-4); the tile look is in the CSS Module.
 */
export default function StreakStats({ stats }) {
  return (
    <div className="row g-2">
      <div className="col-4">
        <div className={`${styles.tile} h-100`}>
          <span className={`${styles.icon} ${styles.purple}`}>
            <CalendarRange size={20} strokeWidth={2} />
          </span>
          <div className={styles.text}>
            <small>Total Rewards</small>
            <strong>{stats.totalRewards}</strong>
          </div>
        </div>
      </div>

      <div className="col-4">
        <div className={`${styles.tile} h-100`}>
          <span className={`${styles.icon} ${styles.green}`}>
            <SquareCheckBig size={20} strokeWidth={2} />
          </span>
          <div className={styles.text}>
            <small>Checked In</small>
            <strong>{stats.checkedIn}</strong>
          </div>
        </div>
      </div>

      <div className="col-4">
        <div className={`${styles.tile} h-100`}>
          <span className={`${styles.icon} ${styles.gold}`}>
            <Star size={20} strokeWidth={2} />
          </span>
          <div className={styles.text}>
            <small>Next Reward</small>
            <strong className={styles.goldText}>{stats.nextReward ? stats.nextReward.label : '—'}</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
