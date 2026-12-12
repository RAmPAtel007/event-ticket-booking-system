import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { Booking, type CreateBookingProps } from '../../src/domain/entities/booking';
import type { BookingRepository } from '../../src/domain/repositories/booking-repository';
import { validBookingProps } from '../support/booking-fixtures';
import { NOW, ONE_DAY_MS } from '../support/event-fixtures';

const HOUR_MS = 60 * 60 * 1000;

/** An empty repository, plus a user and an event that bookings may refer to. */
export interface BookingRepositoryFixture {
  repository: BookingRepository;
  userId: string;
  otherUserId: string;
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

  describe('markCancelled', () => {
    const CANCELLED_AT = new Date(NOW.getTime() + HOUR_MS);

    it('cancels a confirmed booking and returns it as now stored', async () => {
      const booking = newBooking();
      await fixture.repository.create(booking);

      const cancelled = await fixture.repository.markCancelled(booking.id, CANCELLED_AT);

      expect(cancelled?.status).toBe('cancelled');
      expect(cancelled?.cancelledAt).toEqual(CANCELLED_AT);
      expect(view(await fixture.repository.findById(booking.id))).toEqual(view(cancelled));
    });

    it('changes nothing and returns undefined for a booking already cancelled', async () => {
      const booking = newBooking();
      await fixture.repository.create(booking);
      await fixture.repository.markCancelled(booking.id, CANCELLED_AT);

      const again = await fixture.repository.markCancelled(
        booking.id,
        new Date(CANCELLED_AT.getTime() + HOUR_MS),
      );

      expect(again).toBeUndefined();
      expect((await fixture.repository.findById(booking.id))?.cancelledAt).toEqual(CANCELLED_AT);
    });

    it('returns undefined for an unknown id', async () => {
      expect(await fixture.repository.markCancelled(randomUUID(), CANCELLED_AT)).toBeUndefined();
    });

    it('returns undefined for an id that is not a UUID', async () => {
      expect(await fixture.repository.markCancelled('not-a-uuid', CANCELLED_AT)).toBeUndefined();
    });
  });

  describe('findByUser', () => {
    it("returns only that user's bookings, newest first, cancelled ones included", async () => {
      const oldest = newBooking({ bookedAt: NOW });
      const newest = newBooking({ bookedAt: new Date(NOW.getTime() + 2 * HOUR_MS) });
      const cancelled = newBooking({ bookedAt: new Date(NOW.getTime() + HOUR_MS) }).cancel(
        new Date(NOW.getTime() + 3 * HOUR_MS),
      );
      const someoneElses = newBooking({ userId: fixture.otherUserId });
      for (const booking of [oldest, someoneElses, newest, cancelled]) {
        await fixture.repository.create(booking);
      }

      const found = await fixture.repository.findByUser(fixture.userId);

      expect(found.map((booking) => booking.id)).toEqual([newest.id, cancelled.id, oldest.id]);
    });

    it('returns an empty list for a user without bookings', async () => {
      expect(await fixture.repository.findByUser(fixture.otherUserId)).toEqual([]);
    });

    it('returns an empty list for an id that is not a UUID', async () => {
      expect(await fixture.repository.findByUser('not-a-uuid')).toEqual([]);
    });
  });
}
