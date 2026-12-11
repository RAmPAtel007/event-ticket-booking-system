import type { Event } from '../domain/entities/event';

/** The JSON shape of an event in API responses. */
export function toEventResponse(event: Event) {
  return {
    id: event.id,
    code: event.code.value,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: event.startsAt.toISOString(),
    priceCents: event.priceCents,
    seatsAvailable: event.seatsAvailable,
  };
}
