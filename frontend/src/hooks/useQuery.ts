import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { errorMessage } from '../api/error-message';

interface Result<T> {
  /** Which request this result answers, so a stale one is never mistaken for current. */
  requestKey: string;
  data?: T;
  error?: string;
}

export interface Query<T> {
  /** The latest data received; kept while a refresh is loading, so nothing flickers. */
  data: T | undefined;
  isLoading: boolean;
  error: string | undefined;
  reload(): void;
}

/**
 * Loads data for `key` and reloads when the key changes or reload() is called. A newer
 * request cancels the one in flight, so a slow old response never overwrites a newer one.
 */
export function useQuery<T>(key: string, load: (signal: AbortSignal) => Promise<T>): Query<T> {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T>>();
  const [lastData, setLastData] = useState<T>();
  const requestKey = `${key}#${attempt}`;
  // Always calls the latest `load` without making it a reason to fetch again.
  const run = useEffectEvent((signal: AbortSignal) => load(signal));

  useEffect(() => {
    const controller = new AbortController();
    run(controller.signal).then(
      (data) => {
        setResult({ requestKey, data });
        setLastData(data);
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setResult({ requestKey, error: errorMessage(error) });
      },
    );
    return () => controller.abort();
  }, [requestKey]);

  const isCurrent = result?.requestKey === requestKey;
  return {
    data: isCurrent && result.data !== undefined ? result.data : lastData,
    isLoading: !isCurrent,
    error: isCurrent ? result.error : undefined,
    reload: useCallback(() => setAttempt((count) => count + 1), []),
  };
}
