import VrMark from './VrMark';
import { rewardAssets } from '../assets';
import styles from './StreakLoader.module.css';

/** Branded first-open loader (not a generic browser spinner). */
export default function StreakLoader({ label = 'Loading your streak...' }) {
  return (
    <div className={styles.wrap} role="status" aria-live="polite">
      <div className={styles.logo}>
        <span className={styles.halo} aria-hidden="true" />
        <img className={styles.coin} src={rewardAssets.coin} alt="" />
        <div className={styles.mark}>
          <VrMark size={44} />
        </div>
      </div>
      <div className={styles.brand}>
        VELoop <span>Rewards</span>
      </div>
      <p className={styles.label}>{label}</p>
      <div className={styles.bar} aria-hidden="true">
        <i />
      </div>
    </div>
  );
}
