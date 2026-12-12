import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { Booking, type CreateBookingProps } from '../../src/domain/entities/booking';
import type { BookingRepository } from '../../src/domain/repositories/booking-repository';
import { validBookingProps } from '../support/booking-fixtures';
import { NOW, ONE_DAY_MS } from '../support/event-fixtures';

/** An empty repository, plus a user and an event that bookings may refer to. */
export interface BookingRepositoryFixture {
  repository: BookingRepository;
  userId: string;
  eventId: string;
}

export type BookingRepositoryFactory = () => Promise<BookingRepositoryFixture>;

/** Every field in a comparable form. */
function view(booking: Booking | undefined) {
  return (
    booking && {
      id: booking.id,
      userId: booking.userId,
      eventId: booking.eventId,
      tickets: booking.tickets,
      unitPriceCents: booking.unitPriceCents,
      totalPriceCents: booking.totalPriceCents,
      status: booking.status,
      bookedAt: booking.bookedAt.toISOString(),
      cancelledAt: booking.cancelledAt?.toISOString() ?? null,
    }
  );
}

/** The behaviour every BookingRepository must have: run against the fake and PostgreSQL. */
export function bookingRepositoryContract(makeFixture: BookingRepositoryFactory): void {
  let fixture: BookingRepositoryFixture;

  function newBooking(overrides: Partial<CreateBookingProps> = {}): Booking {
    return Booking.create(
      validBookingProps({
        id: randomUUID(),
        userId: fixture.userId,
        eventId: fixture.eventId,
        ...overrides,
      }),
    );
  }

  beforeEach(async () => {
    fixture = await makeFixture();
  });

  describe('create and findById', () => {
    it('stores a confirmed booking and finds it again with every field intact', async () => {
      const booking = newBooking({ tickets: 3, unitPriceCents: 4_999 });

      await fixture.repository.create(booking);

      expect(view(await fixture.repository.findById(booking.id))).toEqual(view(booking));
    });

    it('stores a cancelled booking with its cancellation time', async () => {
      const booking = newBooking().cancel(new Date(NOW.getTime() + ONE_DAY_MS));

      await fixture.repository.create(booking);

      expect(view(await fixture.repository.findById(booking.id))).toEqual(view(booking));
    });

    it('returns undefined for an unknown id', async () => {
      expect(await fixture.repository.findById(randomUUID())).toBeUndefined();
    });

    it('returns undefined for an id that is not a UUID', async () => {
      expect(await fixture.repository.findById('not-a-uuid')).toBeUndefined();
    });
  });
}
