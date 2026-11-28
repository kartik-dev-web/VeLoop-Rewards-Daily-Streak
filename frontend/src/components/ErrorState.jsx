import { RefreshCw, TriangleAlert } from 'lucide-react';
import styles from './ErrorState.module.css';

/** Friendly full-page error with a retry. Never shows raw error names or stack traces. */
export default function ErrorState({ message, onRetry }) {
  return (
    <div className={`${styles.wrap} text-center`} role="alert">
      <div className={`${styles.icon} d-grid`}>
        <TriangleAlert size={28} strokeWidth={2} />
      </div>
      <h2 className={styles.title}>Something went wrong</h2>
      <p className={styles.msg}>{message || 'Unable to load your streak. Please try again.'}</p>
      <button type="button" className={`btn d-inline-flex align-items-center gap-2 ${styles.btn}`} onClick={onRetry}>
        <RefreshCw size={16} strokeWidth={2.2} /> Try again
      </button>
    </div>
  );
}
