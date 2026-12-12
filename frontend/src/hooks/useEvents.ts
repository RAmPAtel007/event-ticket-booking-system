import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../api/error-message';
import type { EventFilters, EventSummary } from '../api/types';
import { useApi } from '../api/useApi';

interface Result {
  /** Which request this result answers, so a stale one is never mistaken for current. */
  requestKey: string;
  events?: EventSummary[];
  error?: string;
}

export interface EventsQuery {
  /** The latest events received; kept while a refresh is loading, so nothing flickers. */
  events: EventSummary[] | undefined;
  isLoading: boolean;
  error: string | undefined;
  reload(): void;
}

/**
 * Upcoming events, or a search when filters are given. A newer request cancels the one
 * still in flight, so a slow old response can never overwrite a newer one.
 */
export function useEvents(filters: EventFilters | undefined): EventsQuery {
  const { eventsApi } = useApi();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result>();
  const [lastEvents, setLastEvents] = useState<EventSummary[]>();

  const filtersKey = JSON.stringify(filters ?? null);
  const requestKey = `${filtersKey}#${attempt}`;

  useEffect(() => {
    const controller = new AbortController();
    const parsed = JSON.parse(filtersKey) as EventFilters | null;
    const request = parsed
      ? eventsApi.search(parsed, controller.signal)
      : eventsApi.listUpcoming(controller.signal);

    request.then(
      (events) => {
        setResult({ requestKey, events });
        setLastEvents(events);
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setResult({ requestKey, error: errorMessage(error) });
      },
    );
    return () => controller.abort();
  }, [eventsApi, filtersKey, requestKey]);

  const isCurrent = result?.requestKey === requestKey;
  return {
    events: isCurrent && result.events ? result.events : lastEvents,
    isLoading: !isCurrent,
    error: isCurrent ? result.error : undefined,
    reload: useCallback(() => setAttempt((count) => count + 1), []),
  };
}
