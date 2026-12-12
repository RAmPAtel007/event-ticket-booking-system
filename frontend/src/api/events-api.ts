import type { HttpClient } from './http-client';
import type { Booking, EventFilters, EventSummary } from './types';

export interface EventsApi {
  listUpcoming(signal?: AbortSignal): Promise<EventSummary[]>;
  search(filters: EventFilters, signal?: AbortSignal): Promise<EventSummary[]>;
  book(eventId: string, tickets: number): Promise<Booking>;
}

export function createEventsApi(http: HttpClient): EventsApi {
  return {
    async listUpcoming(signal) {
      const { events } = await http.request<{ events: EventSummary[] }>({
        method: 'GET',
        path: '/events',
        signal,
      });
      return events;
    },
    async search(filters, signal) {
      const { events } = await http.request<{ events: EventSummary[] }>({
        method: 'GET',
        path: '/events/search',
        query: { ...filters },
        signal,
      });
      return events;
    },
    async book(eventId, tickets) {
      const { booking } = await http.request<{ booking: Booking }>({
        method: 'POST',
        path: `/events/${encodeURIComponent(eventId)}/book`,
        body: { tickets },
      });
      return booking;
    },
  };
}
