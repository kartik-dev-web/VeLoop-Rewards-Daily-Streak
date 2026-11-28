import styles from './AnimatedAsset.module.css';

/**
 * Subtle "premium" motion for ONE supplied static asset (gift, crown, hero art):
 *   - slow floating + a tiny rotation
 *   - a soft shine that sweeps across the artwork, clipped to the image's own shape (CSS mask)
 *   - a gentle glow behind it
 * Pure CSS (no video/GIF weight). prefers-reduced-motion turns all of it off (see index.css).
 * It never shakes, flashes or throws particles.
 */
export default function AnimatedAsset({ src, className = '', imgClassName = '', variant = 'soft', delay = 0, glow = true, alt = '', ...rest }) {
  return (
    <span
      className={`${styles.wrap} ${styles[variant]} ${className}`}
      style={{ '--asset': `url("${src}")`, '--delay': `${delay}s` }}
      {...rest}
    >
      {glow && <span className={styles.glow} aria-hidden="true" />}
      <span className={styles.mover}>
        <img className={`${styles.img} ${imgClassName}`} src={src} alt={alt} decoding="async" />
        <span className={styles.shine} aria-hidden="true" />
      </span>
    </span>
  );
}
