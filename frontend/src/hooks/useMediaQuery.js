import { useEffect, useState } from 'react';

/**
 * Tracks a CSS media query in React. Listens to the query's own `change` event and, as a
 * belt-and-braces fallback, to window `resize` (some environments - e.g. devtools/device
 * emulation - change the viewport without dispatching `change`).
 */
export function useMediaQuery(query) {
  const get = () => typeof window !== 'undefined' && window.matchMedia(query).matches;
  const [matches, setMatches] = useState(get);

  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    window.addEventListener('resize', onChange);
    return () => {
      mq.removeEventListener('change', onChange);
      window.removeEventListener('resize', onChange);
    };
  }, [query]);

  return matches;
}
