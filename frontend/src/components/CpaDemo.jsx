import VrMark from './VrMark';
import styles from './CpaDemo.module.css';

/**
 * PLACEHOLDER for the real CPA / advertisement integration (done later by the VELoop team).
 * It never grants anything: the reward is only given by the backend's confirm step.
 */
export default function CpaDemo({ durationMs }) {
  return (
    <div className={styles.wrap}>
      <div className={styles.adCard} aria-hidden="true">
        <span className={styles.adTag}>Advertisement</span>
        <div className={styles.adArt}>
          <VrMark size={54} />
        </div>
        <div className={styles.adLine} />
        <div className={`${styles.adLine} ${styles.short}`} />
      </div>
      <h2 className={styles.title}>Preparing your reward...</h2>
      <p className={styles.sub}>Advertisement / Reward Verification</p>
      <div className={styles.progress} role="progressbar" aria-label="Verifying reward">
        <i style={{ animationDuration: `${durationMs}ms` }} />
      </div>
      <p className={styles.wait}>Please wait...</p>
    </div>
  );
}
