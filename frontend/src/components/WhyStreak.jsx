import { CalendarCheck, Gift, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { whyAssets } from '../assets';
import styles from './WhyStreak.module.css';

/**
 * Static information strip (marketing copy, not account state), on the Bootstrap grid
 * (row + col-3 = four across; 2 x 2 below 376px - see the CSS Module).
 * Mobile shows the supplied 3D artwork; tablet/desktop show outline icons in tinted circles.
 */
export default function WhyStreak({ mobile }) {
  const items = [
    {
      img: whyAssets.stayActive,
      Icon: CalendarCheck,
      tone: 'purple',
      title: mobile ? 'Stay Active' : 'Login Daily',
      text: mobile ? 'Keep your streak alive & earn more!' : 'Keep your streak alive to earn more!',
    },
    { img: whyAssets.biggerStreak, Icon: TrendingUp, tone: 'orange', title: 'Bigger Streak', text: 'More consecutive logins, bigger rewards!' },
    { img: whyAssets.exclusive, Icon: Gift, tone: 'purple', title: 'Exclusive Rewards', text: 'Get coins, gift cards & special bonuses!' },
    { img: whyAssets.trust, Icon: ShieldCheck, tone: 'green', title: "Don't Miss Out", text: 'Come back every day & unlock all rewards!' },
  ];

  return (
    <section className={`${styles.box} p-2 p-md-3`} aria-labelledby="why-title">
      <h2 id="why-title" className={`${styles.heading} d-flex d-md-none align-items-center justify-content-center gap-2 mb-2`}>
        <Sparkles size={12} className={styles.spark} /> Why Maintain Your Streak?{' '}
        <Sparkles size={12} className={styles.spark} />
      </h2>
      <ul className="row gx-0 gy-3 gy-sm-0 list-unstyled m-0 p-0">
        {items.map(({ img, Icon, tone, title, text }) => (
          <li key={title} className={`col-3 ${styles.item}`}>
            <div className="d-flex flex-column flex-md-row align-items-center gap-1 gap-md-3 text-center text-md-start px-1 px-md-3 h-100">
              {mobile ? (
                <img src={img} alt="" className={styles.icon} loading="lazy" />
              ) : (
                <span className={`${styles.circle} ${styles[tone]} d-grid flex-shrink-0`} aria-hidden="true">
                  <Icon size={22} strokeWidth={1.9} />
                </span>
              )}
              <div>
                <strong>{title}</strong>
                <p>{text}</p>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
