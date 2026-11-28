import { Check, ChevronRight, Lock } from 'lucide-react';
import { rewardAssets } from '../assets';
import { rewardValue } from '../utils/format';
import AnimatedAsset from './AnimatedAsset';
import Countdown from './Countdown';
import styles from './RewardCard.module.css';

/**
 * One day card. `card.status` (CLAIMED / AVAILABLE / LOCKED / MISSED) and `isToday` are decided
 * by the backend; this component only chooses how each state LOOKS.
 */
export default function RewardCard({ card, clock, busy, onClaim, onCountdownFinish }) {
  const { day, status, isToday, reward } = card;
  const claimed = status === 'CLAIMED';
  const available = status === 'AVAILABLE';
  const missed = status === 'MISSED';
  const nextLocked = status === 'LOCKED' && isToday;
  const ultimate = reward.assetType === 'crown';

  let corner = null;
  if (claimed) {
    corner = (
      <span className={styles.check} aria-hidden="true">
        <Check size={13} strokeWidth={3.2} />
      </span>
    );
  } else if (available) corner = <span className={`${styles.tag} ${styles.tagToday}`}>Today</span>;
  else if (nextLocked) corner = <span className={`${styles.tag} ${styles.tagNext}`}>Next</span>;
  else if (reward.badge) {
    corner = <span className={`${styles.tag} ${ultimate ? styles.tagVip : styles.tagBadge}`}>{reward.badge}</span>;
  }

  return (
    <article
      className={`${styles.card} ${ultimate ? styles.ultimate : ''}`}
      data-status={status}
      data-today={isToday ? 'true' : 'false'}
      aria-label={`Day ${day}: ${reward.title}, ${reward.label}. ${status.toLowerCase()}`}
    >
      <div className={styles.top}>
        <span className={styles.dayPill}>Day {day}</span>
        {corner}
      </div>

      <div className={styles.artWrap}>
        {ultimate || reward.assetType === 'gift-box' ? (
          // Day 4 gift and Day 7 crown get the subtle float + shine treatment.
          <AnimatedAsset className={styles.animated} src={rewardAssets[reward.assetType]} delay={ultimate ? 1.2 : 0} />
        ) : (
          <img className={styles.art} src={rewardAssets[reward.assetType]} alt="" loading="lazy" />
        )}
      </div>

      <div className={styles.title}>{reward.title}</div>
      <div className={styles.value}>{rewardValue(reward)}</div>
      <div className={styles.sub}>{reward.subtitle}</div>

      <div className={styles.action}>
        {claimed && (
          <div className={styles.claimed}>
            <Check size={14} strokeWidth={3} /> Claimed
          </div>
        )}

        {available && (
          <button type="button" className={styles.claimBtn} onClick={onClaim} disabled={busy}>
            <span className={styles.long}>Claim Reward</span>
            <span className={styles.short}>Claim Now</span>
            <ChevronRight size={15} strokeWidth={3} />
          </button>
        )}

        {nextLocked && card.nextClaimAt && <Countdown key={`${card.nextClaimAt}-${clock.receivedAt}`} target={card.nextClaimAt} clock={clock} onFinish={onCountdownFinish} />}
        {nextLocked && !card.nextClaimAt && (
          <div className={styles.locked}>
            <Lock size={13} strokeWidth={2.2} /> Locked
          </div>
        )}

        {status === 'LOCKED' && !nextLocked && (
          <div className={styles.locked}>
            <Lock size={13} strokeWidth={2.2} /> Locked
          </div>
        )}

        {missed && <div className={styles.locked}>Missed</div>}
      </div>
    </article>
  );
}
