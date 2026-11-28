import { ArrowLeft, CalendarCheck, Gem } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { flame } from '../assets';
import { streakHint, streakLabel } from '../utils/format';
import styles from './StreakHeader.module.css';

/**
 * Mobile: back arrow + "Daily Streak" + flame, VE balance chip on the right.
 * Tablet/desktop: calendar icon + title + subtitle, VE chip (below lg) and "N Day Streak" badge.
 * Show/hide per breakpoint uses Bootstrap display utilities (d-md-*, d-lg-none).
 * Streak count and balance come from the backend.
 */
export default function StreakHeader({ currentStreak, balance, onOpenCalendar }) {
  const navigate = useNavigate();
  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate('/'));

  return (
    <header className={`${styles.header} d-flex align-items-center gap-3`}>
      <button type="button" className={`${styles.back} d-grid d-md-none`} onClick={goBack} aria-label="Go back">
        <ArrowLeft size={20} strokeWidth={2.2} />
      </button>
      <span className={`${styles.calIcon} d-none d-md-grid`} aria-hidden="true">
        <CalendarCheck size={22} strokeWidth={2} />
      </span>

      <div className={`${styles.titleBox} flex-grow-1`}>
        <h1 className={`${styles.title} d-flex align-items-center gap-1`}>
          Daily Streak <img className="d-md-none" src={flame} alt="" width="18" height="18" />
        </h1>
        <p className={`${styles.sub} d-none d-md-block`}>Login daily, maintain your streak, and unlock bigger rewards every day!</p>
      </div>

      <div className={`${styles.right} d-flex align-items-center gap-2 gap-md-3 flex-shrink-0`}>
        <div
          className={`${styles.balance} d-inline-flex d-lg-none align-items-center gap-2`}
          title="Your VE balance"
          aria-label={`Balance ${balance} VEs`}
        >
          <Gem className={styles.balanceIcon} size={20} strokeWidth={1.8} aria-hidden="true" />
          <span>{balance}</span>
        </div>

        <button
          type="button"
          className={`${styles.badge} d-none d-md-inline-flex align-items-center`}
          onClick={onOpenCalendar}
          aria-label="Open streak history"
        >
          <img src={flame} alt="" className={styles.badgeFlame} />
          <span className={`${styles.badgeText} d-flex flex-column`}>
            <strong>{streakLabel(currentStreak)}</strong>
            <small>{streakHint(currentStreak)}</small>
          </span>
        </button>
      </div>
    </header>
  );
}
