import styles from './StreakSkeleton.module.css';

const Block = ({ className = '' }) => <div className={`${styles.block} ${className}`} />;

/**
 * Dark, purple-tinted shimmer placeholders shaped like the real page. Never a blank page.
 * It uses the SAME Bootstrap grid classes as the real page (row / col-*), so nothing jumps
 * when the content arrives.
 */
export default function StreakSkeleton() {
  return (
    <div className="d-flex flex-column gap-3" aria-busy="true" aria-label="Loading your streak">
      <div className="d-flex align-items-center gap-3">
        <Block className={styles.circle} />
        <Block className={styles.headTitle} />
        <Block className={`${styles.headChip} ms-auto`} />
      </div>

      <Block className={`${styles.banner} d-md-none`} />

      <div className="row g-3 g-lg-4">
        <div className="col-12 col-lg-7">
          <Block className={`${styles.hero} d-none d-md-block mb-3`} />
          <div className="row g-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="col-4">
                <Block className={styles.stat} />
              </div>
            ))}
          </div>
        </div>
        <div className="col-12 col-lg-5">
          <Block className={styles.ultimate} />
        </div>
      </div>

      <Block className={`${styles.divider} mx-auto`} />

      <div className={`row g-2 g-md-3 g-lg-2 ${styles.grid}`}>
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className={`${i === 6 ? 'col-12 col-md-6' : 'col-6 col-md-3'} col-lg ${styles.cell} ${i === 6 ? styles.last : ''}`}>
            <Block className={styles.card} />
          </div>
        ))}
      </div>

      <Block className={styles.info} />
      <Block className={styles.footer} />
    </div>
  );
}
