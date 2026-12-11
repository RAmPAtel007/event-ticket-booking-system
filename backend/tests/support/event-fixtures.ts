import type { CreateEventProps } from '../../src/domain/entities/event';

/** A fixed "now" so time-based rules give the same result on every run. */
export const NOW = new Date('2027-01-01T10:00:00.000Z');

export const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function daysFromNow(days: number): Date {
  return new Date(NOW.getTime() + days * ONE_DAY_MS);
}

/** Valid event properties; override only what a test cares about. */
export function validEventProps(overrides: Partial<CreateEventProps> = {}): CreateEventProps {
  return {
    id: 'event-1',
    code: 'ROCK-2027',
    name: 'Rock Night',
    venue: 'NSCI Dome, Mumbai',
    category: 'concert',
    startsAt: daysFromNow(30),
    priceCents: 150_000,
    seatsAvailable: 200,
    ...overrides,
  };
}
