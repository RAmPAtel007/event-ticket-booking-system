import type { MyBooking } from '../api/types';

const DAY_MS = 24 * 60 * 60 * 1000;

/** A confirmed, cancellable booking for an upcoming event; override what a test needs. */
export function myBookingFixture(overrides: Partial<MyBooking> = {}): MyBooking {
  return {
    id: 'b-hamlet',
    eventId: 'e-hamlet',
    tickets: 2,
    unitPriceCents: 80_000,
    totalPriceCents: 160_000,
    status: 'confirmed',
    bookedAt: new Date(Date.now() - DAY_MS).toISOString(),
    cancelledAt: null,
    canCancel: true,
    event: {
      id: 'e-hamlet',
      code: 'HAMLET-PUNE',
      name: 'Hamlet',
      venue: 'Prithvi Theatre, Mumbai',
      startsAt: new Date(Date.now() + 12 * DAY_MS).toISOString(),
    },
    ...overrides,
  };
}
