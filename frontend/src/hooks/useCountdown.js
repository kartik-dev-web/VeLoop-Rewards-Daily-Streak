import { useEffect, useRef, useState } from 'react';

/**
 * Visual countdown to `target` (an ISO string from the backend, e.g. nextClaimAt).
 *
 *   estimatedServerNow = serverTime + (performance.now() - receivedAt)
 *   remaining          = target - estimatedServerNow
 *
 * The device clock (Date.now) is never used. The countdown is only a picture: when it
 * reaches zero we do NOT unlock anything - we call onFinish(), which asks the backend for
 * fresh state, and the UI changes only if the backend says the reward is AVAILABLE.
 */
export function useCountdown({ target, serverTime, receivedAt, onFinish }) {
  const compute = () => {
    if (!target || !serverTime) return null;
    const estimatedServerNow = Date.parse(serverTime) + (performance.now() - receivedAt);
    return Math.max(0, Date.parse(target) - estimatedServerNow);
  };

  const [remainingMs, setRemainingMs] = useState(compute);
  const onFinishRef = useRef(onFinish);
  const coolingDown = useRef(false);

  useEffect(() => {
    onFinishRef.current = onFinish;
  });

  useEffect(() => {
    coolingDown.current = false;
    if (!target) return undefined;

    const id = setInterval(() => {
      const ms = compute();
      setRemainingMs(ms);
      if (ms !== null && ms <= 0 && !coolingDown.current) {
        coolingDown.current = true; // ask once, then wait before asking again
        onFinishRef.current?.();
        setTimeout(() => {
          coolingDown.current = false;
        }, 3000);
      }
    }, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, serverTime, receivedAt]);

  return { remainingMs, text: formatCountdown(remainingMs) };
}

export function formatCountdown(ms) {
  if (ms === null || ms === undefined) return '--:--:--';
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
}
