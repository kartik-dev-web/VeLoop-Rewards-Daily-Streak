import { heroAssets } from '../assets';
import AnimatedAsset from './AnimatedAsset';
import styles from './HeroBanner.module.css';

/** Mobile: the supplied banner artwork. Desktop/tablet: gift art + live headline text + stats (children). */
export default function HeroBanner({ variant, children }) {
  if (variant === 'mobile') {
    return (
      <div className={styles.mobile}>
        <img
          src={heroAssets.heroMobile}
          alt="Login Daily & Earn Bigger Rewards! Maintain your streak and unlock exciting rewards every day."
          fetchPriority="high"
        />
      </div>
    );
  }

  return (
    <section className={styles.hero} aria-label="Daily check-in rewards">
      <div className={styles.top}>
        <AnimatedAsset className={styles.art} variant="hero" src={heroAssets.heroGift} />
        <div className={styles.copy}>
          <h2 className={styles.kicker}>Daily Check-In</h2>
          <p className={styles.big}>Rewards</p>
          <p className={styles.lead}>
            Check in every day and earn
            <br />
            <em>exciting rewards!</em>
          </p>
        </div>
      </div>
      {children}
    </section>
  );
}
