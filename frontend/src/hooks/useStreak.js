import { useCallback, useEffect, useRef, useState } from 'react';
import { streakApi } from '../services/streakApi';
import { errorMessage } from '../utils/errorMessage';

/**
 * Loads the whole Daily Streak page state from the BACKEND. Nothing here is computed in
 * React: the server decides streak, day, card states, rewards, balance and timers.
 *
 * `receivedAt` is a performance.now() stopwatch stamp taken when the response arrived. The
 * countdown uses it (together with the server's `serverTime`) so it never trusts the device
 * clock - performance.now() is not affected by the user changing the system time.
 */
export function useStreak() {
  const [state, setState] = useState({ data: null, receivedAt: 0, loading: true, error: '' });
  const mounted = useRef(true);

  const fetchState = useCallback(async ({ silent } = {}) => {
    if (!silent) setState((s) => ({ ...s, loading: s.data === null, error: '' }));
    try {
      const data = await streakApi.getStreak();
      if (mounted.current) setState({ data, receivedAt: performance.now(), loading: false, error: '' });
      return data;
    } catch (err) {
      if (mounted.current) setState((s) => ({ ...s, loading: false, error: errorMessage(err) }));
      return null;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    fetchState();
    return () => {
      mounted.current = false;
    };
  }, [fetchState]);

  // refetch() redraws the entire page from the backend. Used after every claim and when a
  // countdown reaches zero. It keeps showing the current page (no skeleton flash).
  const refetch = useCallback(() => fetchState({ silent: true }), [fetchState]);
  const retry = useCallback(() => fetchState(), [fetchState]);

  return { ...state, refetch, retry };
}
