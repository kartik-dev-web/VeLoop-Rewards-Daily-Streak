import { ChevronRight } from 'lucide-react';
import VrMark from './VrMark';
import styles from './TrustFooter.module.css';

/** Static trust strip: "Official rewards only on VeloopRewards.in". Bootstrap flex utilities handle the layout. */
export default function TrustFooter() {
  return (
    <footer className={`${styles.strip} d-flex align-items-center justify-content-md-center gap-3`}>
      <VrMark size={34} />
      <p className={`${styles.text} d-flex flex-column flex-md-row align-items-md-center gap-md-3 flex-grow-1 flex-md-grow-0 m-0`}>
        <span>
          Official rewards only on <strong>VeloopRewards.in</strong>
        </span>
        <span className="d-none d-md-inline text-secondary" aria-hidden="true">|</span>
        <span>Stay active, stay rewarded!</span>
      </p>
      <ChevronRight className="d-md-none flex-shrink-0" size={20} strokeWidth={2.2} aria-hidden="true" />
    </footer>
  );
}
