import type { EventFilters, EventSummary } from '../api/types';
import { useApi } from '../api/useApi';
import { useQuery } from './useQuery';

export interface EventsQuery {
  /** The latest events received; kept while a refresh is loading, so nothing flickers. */
  events: EventSummary[] | undefined;
  isLoading: boolean;
  error: string | undefined;
  reload(): void;
}

/** Upcoming events, or a search when filters are given. */
export function useEvents(filters: EventFilters | undefined): EventsQuery {
  const { eventsApi } = useApi();
  const query = useQuery(JSON.stringify(filters ?? null), (signal) =>
    filters ? eventsApi.search(filters, signal) : eventsApi.listUpcoming(signal),
  );
  return { ...query, events: query.data };
}
