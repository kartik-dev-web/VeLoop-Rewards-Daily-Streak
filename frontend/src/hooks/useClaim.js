import { useCallback, useEffect, useRef, useState } from 'react';
import { streakApi } from '../services/streakApi';
import { errorMessage } from '../utils/errorMessage';

const MIN_AD_DISPLAY_MS = 1800; // so the demo screen never just flashes
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Claim state machine:
 *   idle -> initiating -> ad -> confirming -> success | error
 *
 * - initiate: backend validates and returns a claimToken (grants nothing).
 * - ad: the placeholder CPA demo screen. It NEVER grants anything.
 * - confirm: backend re-validates and grants inside a transaction.
 * - afterwards the whole page is re-fetched from the backend (no manual card edits).
 *
 * Double-click protection: start() is ignored unless idle (UX only - the backend
 * independently prevents duplicate claims).
 */
export function useClaim(refetch) {
  const [state, setState] = useState({ phase: 'idle', session: null, result: null, error: '', durationMs: 0 });
  const busy = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const set = useCallback((patch) => alive.current && setState((s) => ({ ...s, ...patch })), []);

  const fail = useCallback(
    async (err) => {
      set({ phase: 'error', error: errorMessage(err) });
      busy.current = false;
      await refetch(); // resync with the backend (e.g. after STREAK_RESET / STILL_LOCKED)
    },
    [refetch, set]
  );

  const start = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    set({ phase: 'initiating', error: '', result: null });

    let session;
    try {
      session = await streakApi.initiateClaim();
    } catch (err) {
      await fail(err);
      return;
    }

    const durationMs = Math.max(session.minAdSeconds * 1000 + 300, MIN_AD_DISPLAY_MS);
    set({ phase: 'ad', session, durationMs });
    await sleep(durationMs);
    if (!alive.current) return;

    set({ phase: 'confirming' });
    let result = null;
    for (let attempt = 0; attempt < 3 && !result; attempt += 1) {
      try {
        result = await streakApi.confirmClaim(session.claimToken);
      } catch (err) {
        const wait = err.response?.data?.retryAfterSeconds;
        if (wait && attempt < 2) await sleep(wait * 1000 + 200); // server wants a little longer
        else {
          await fail(err);
          return;
        }
      }
    }

    await refetch(); // redraw the whole page from the backend
    set({ phase: 'success', result });
    busy.current = false;
  }, [fail, refetch, set]);

  const close = useCallback(() => {
    if (state.phase === 'ad' || state.phase === 'initiating' || state.phase === 'confirming') return;
    busy.current = false;
    set({ phase: 'idle', session: null, result: null, error: '' });
  }, [set, state.phase]);

  return { ...state, start, close, isBusy: state.phase !== 'idle' };
}
