import { useEffect, useRef } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Check, TriangleAlert } from 'lucide-react';
import { rewardAssets } from '../assets';
import { rewardValue } from '../utils/format';
import CpaDemo from './CpaDemo';
import styles from './ClaimModal.module.css';

/**
 * Overlay for the whole claim flow: demo ad -> verifying -> success reveal, or a friendly error.
 * Closing is disabled while the claim is in progress (no skipping the ad step).
 */
export default function ClaimModal({ claim }) {
  const { phase, result, error, durationMs } = claim;
  const open = phase !== 'idle';
  const closable = phase === 'success' || phase === 'error';
  const btnRef = useRef(null);
  const dialogRef = useRef(null);

  // Move focus into the dialog when it opens (keyboard / screen-reader users).
  useEffect(() => {
    if (open) dialogRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (closable) btnRef.current?.focus();
  }, [closable]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && closable && claim.close();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, closable, claim]);

  return (
    <MotionConfig reducedMotion="user">
    <AnimatePresence>
      {open && (
        <motion.div
          className={styles.overlay}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && closable && claim.close()}
        >
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-label="Claim reward"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.22 }}
          >
            {(phase === 'initiating' || phase === 'ad' || phase === 'confirming') && (
              <CpaDemo durationMs={phase === 'initiating' ? 1800 : durationMs} key={phase === 'initiating' ? 'i' : 'a'} />
            )}

            {phase === 'success' && result && (
              <div className={`${styles.center} d-flex flex-column align-items-center text-center gap-1`}>
                <motion.img
                  className={styles.rewardArt}
                  src={rewardAssets[result.reward.assetType]}
                  alt=""
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 180, damping: 14 }}
                />
                <div className={styles.okIcon}>
                  <Check size={18} strokeWidth={3.2} />
                </div>
                <h2 className={styles.title}>Day {result.day} claimed!</h2>
                <p className={styles.amount}>
                  {rewardValue(result.reward)} <small>{result.reward.currency === 'INR' ? result.reward.subtitle : 'VEs'}</small>
                </p>
                <p className={styles.sub}>Added to your wallet. Come back for your next reward!</p>
                {result.balances && (
                  <p className={styles.balance}>
                    Balance: <strong>{result.balances.VES} VEs</strong>
                    {result.balances.GIFT_INR > 0 && <> · Gift cards: <strong>₹{result.balances.GIFT_INR}</strong></>}
                  </p>
                )}
                <button ref={btnRef} type="button" className={`btn w-100 ${styles.btn}`} onClick={claim.close}>
                  Continue
                </button>
              </div>
            )}

            {phase === 'error' && (
              <div className={`${styles.center} d-flex flex-column align-items-center text-center gap-1`}>
                <div className={styles.errIcon}>
                  <TriangleAlert size={26} strokeWidth={2} />
                </div>
                <h2 className={styles.title}>Couldn't claim reward</h2>
                <p className={styles.sub}>{error}</p>
                <button ref={btnRef} type="button" className={`btn w-100 ${styles.btn}`} onClick={claim.close}>
                  OK
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </MotionConfig>
  );
}
