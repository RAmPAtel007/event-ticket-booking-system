import { useEffect, useState } from 'react';

/**
 * The current time, refreshed every `intervalMs`, so time-based rules (has this event
 * started?) update on screen while the page stays open.
 */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
