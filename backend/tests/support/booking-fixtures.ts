import type { CreateBookingProps } from '../../src/domain/entities/booking';
import { NOW } from './event-fixtures';

/** A valid confirmed booking; override only what a test cares about. */
export function validBookingProps(overrides: Partial<CreateBookingProps> = {}): CreateBookingProps {
  return {
    id: 'booking-1',
    userId: 'user-1',
    eventId: 'event-1',
    tickets: 2,
    unitPriceCents: 150_000,
    bookedAt: NOW,
    status: 'confirmed',
    cancelledAt: null,
    ...overrides,
  };
}
