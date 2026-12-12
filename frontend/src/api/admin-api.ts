import type { HttpClient } from './http-client';
import type { EventCategory, EventSummary } from './types';

/** The details an admin can edit. The seat count changes only through add-seats and bookings. */
export interface EventDetailsInput {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  /** ISO 8601 instant. */
  startsAt: string;
  priceCents: number;
}

export interface NewEventInput extends EventDetailsInput {
  seatsAvailable: number;
}

/** Admin-only calls. The API refuses them for anyone else; hiding the screens is just UX. */
export interface AdminApi {
  createEvent(input: NewEventInput): Promise<EventSummary>;
  updateEvent(eventId: string, details: EventDetailsInput): Promise<EventSummary>;
  addSeats(eventId: string, seats: number): Promise<EventSummary>;
  deleteEvent(eventId: string): Promise<void>;
}

const eventPath = (eventId: string) => `/events/${encodeURIComponent(eventId)}`;

export function createAdminApi(http: HttpClient): AdminApi {
  return {
    async createEvent(input) {
      const { event } = await http.request<{ event: EventSummary }>({
        method: 'POST',
        path: '/events',
        body: input,
      });
      return event;
    },
    async updateEvent(eventId, details) {
      const { event } = await http.request<{ event: EventSummary }>({
        method: 'PUT',
        path: eventPath(eventId),
        body: details,
      });
      return event;
    },
    async addSeats(eventId, seats) {
      const { event } = await http.request<{ event: EventSummary }>({
        method: 'POST',
        path: `${eventPath(eventId)}/add-seats`,
        body: { seats },
      });
      return event;
    },
    async deleteEvent(eventId) {
      await http.request<undefined>({ method: 'DELETE', path: eventPath(eventId) });
    },
  };
}
