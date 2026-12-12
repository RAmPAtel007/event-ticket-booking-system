import type { EventSummary } from '../api/types';

const DAY_MS = 24 * 60 * 60 * 1000;

/** An upcoming event; override only what a test cares about. */
export function eventFixture(overrides: Partial<EventSummary> = {}): EventSummary {
  return {
    id: 'e-rock',
    code: 'ROCK-2027',
    name: 'Rock Night',
    venue: 'NSCI Dome, Mumbai',
    category: 'concert',
    startsAt: new Date(Date.now() + 30 * DAY_MS).toISOString(),
    priceCents: 150_000,
    seatsAvailable: 200,
    ...overrides,
  };
}
