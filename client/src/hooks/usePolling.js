import { useEffect, useRef } from 'react';

// Calls fn now and then every `ms` while the tab is visible.
export function usePolling(fn, ms) {
  const saved = useRef(fn);
  saved.current = fn;

  useEffect(() => {
    let stopped = false;
    const tick = () => {
      if (!stopped && !document.hidden) saved.current();
    };
    tick();
    const timer = setInterval(tick, ms);
    document.addEventListener('visibilitychange', tick);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [ms]);
}
