import { Check, Lock } from 'lucide-react';
import { heroAssets } from '../assets';
import { rewardValue } from '../utils/format';
import AnimatedAsset from './AnimatedAsset';
import styles from './UltimateReward.module.css';

/**
 * Large reward box. Everything shown (amount, type, unlock day, status) comes from the
 * backend's `ultimateReward`, so changing the config changes the UI with no React change.
 */
export default function UltimateReward({ reward, compact }) {
  if (!reward) return null;
  const claimed = reward.status === 'CLAIMED';
  const available = reward.status === 'AVAILABLE';
  const unlockText = claimed ? 'Claimed' : available ? 'Claim today!' : <>Unlock on <b>Day {reward.unlockDay}</b></>;

  return (
    <section className={`${styles.box} ${compact ? styles.compact : ''}`} aria-label="Ultimate reward">
      <AnimatedAsset className={styles.art} variant="hero" delay={0.6} src={heroAssets.heroCrown} />

      <div className={styles.info}>
        <h2 className={styles.title}>Ultimate Reward</h2>
        <p className={styles.value}>{rewardValue(reward)}</p>
        <span className={styles.chip}>
          <span className={styles.amz} aria-hidden="true">a</span>
          {reward.subtitle}
        </span>
        <p className={`${styles.unlock} ${styles.inline}`}>{unlockText}</p>
      </div>

      <div className={`${styles.lockBox} ${claimed ? styles.done : ''}`}>
        <span className={styles.lockIcon}>{claimed ? <Check size={22} strokeWidth={2.5} /> : <Lock size={22} strokeWidth={2} />}</span>
        <p className={styles.unlock}>{unlockText}</p>
      </div>
    </section>
  );
}
