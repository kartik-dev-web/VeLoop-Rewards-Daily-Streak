import { Lock } from 'lucide-react';
import { useCountdown } from '../hooks/useCountdown';
import styles from './RewardCard.module.css';

/**
 * Visual countdown on the next card. Driven by backend timestamps (nextClaimAt/serverTime).
 * It owns its own 250ms ticker so only this small piece re-renders each tick.
 */
export default function Countdown({ target, clock, onFinish }) {
  const { text } = useCountdown({ target, serverTime: clock.serverTime, receivedAt: clock.receivedAt, onFinish });
  return (
    <div className={styles.locked} role="timer" aria-label={`Next reward unlocks in ${text}`}>
      <Lock size={13} strokeWidth={2.2} />
      <span className={styles.timer}>{text}</span>
    </div>
  );
}
