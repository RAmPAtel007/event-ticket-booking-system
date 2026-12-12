import { describe, expect, it } from 'vitest';
import { Booking, MAX_BOOKING_TOTAL_CENTS } from '../../../src/domain/entities/booking';
import { ConflictError, ValidationError } from '../../../src/domain/errors';
import { validBookingProps } from '../../support/booking-fixtures';
import { NOW, ONE_DAY_MS } from '../../support/event-fixtures';

const LATER = new Date(NOW.getTime() + ONE_DAY_MS);

function expectInvalid(attempt: () => unknown, code: string): void {
  expect(attempt).toThrow(ValidationError);
  expect(attempt).toThrow(expect.objectContaining({ code }));
}

describe('Booking', () => {
  describe('create', () => {
    it('holds every field of a confirmed booking', () => {
      const booking = Booking.create(validBookingProps());

      expect(booking.id).toBe('booking-1');
      expect(booking.userId).toBe('user-1');
      expect(booking.eventId).toBe('event-1');
      expect(booking.tickets).toBe(2);
      expect(booking.unitPriceCents).toBe(150_000);
      expect(booking.bookedAt).toEqual(NOW);
      expect(booking.status).toBe('confirmed');
      expect(booking.cancelledAt).toBeNull();
    });

    it('always computes the total as tickets × price per ticket', () => {
      expect(
        Booking.create(validBookingProps({ tickets: 3, unitPriceCents: 999 })).totalPriceCents,
      ).toBe(2997);
    });

    it('allows free tickets', () => {
      expect(Booking.create(validBookingProps({ unitPriceCents: 0 })).totalPriceCents).toBe(0);
    });

    it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
      'rejects %s tickets as INVALID_TICKET_COUNT',
      (tickets) => {
        expectInvalid(() => Booking.create(validBookingProps({ tickets })), 'INVALID_TICKET_COUNT');
      },
    );

    it.each([-1, 0.5, Number.NaN])('rejects a price of %s cents as INVALID_PRICE', (price) => {
      expectInvalid(
        () => Booking.create(validBookingProps({ unitPriceCents: price })),
        'INVALID_PRICE',
      );
    });

    it('rejects a total too large to store exactly', () => {
      expectInvalid(
        () =>
          Booking.create(
            validBookingProps({
              tickets: 2,
              unitPriceCents: Math.ceil(MAX_BOOKING_TOTAL_CENTS / 2) + 1,
            }),
          ),
        'BOOKING_TOTAL_TOO_LARGE',
      );
    });

    it('rejects an invalid booking time', () => {
      expectInvalid(
        () => Booking.create(validBookingProps({ bookedAt: new Date('not a date') })),
        'INVALID_BOOKING_TIME',
      );
    });

    it('rejects an unknown status', () => {
      expectInvalid(
        () => Booking.create(validBookingProps({ status: 'refunded' })),
        'INVALID_BOOKING_STATE',
      );
    });

    it.each([
      ['a confirmed booking with a cancellation time', { status: 'confirmed', cancelledAt: LATER }],
      [
        'a cancelled booking without a cancellation time',
        { status: 'cancelled', cancelledAt: null },
      ],
      [
        'a cancellation before the booking was made',
        { status: 'cancelled', cancelledAt: new Date(NOW.getTime() - 1) },
      ],
    ])('rejects %s as INVALID_BOOKING_STATE', (_label, overrides) => {
      expectInvalid(() => Booking.create(validBookingProps(overrides)), 'INVALID_BOOKING_STATE');
    });

    it('returns copies of its dates, so callers cannot change the booking through them', () => {
      const booking = Booking.create(validBookingProps());

      booking.bookedAt.setFullYear(1999);

      expect(booking.bookedAt).toEqual(NOW);
    });
  });

  describe('isOwnedBy', () => {
    it('is true only for the user who made the booking', () => {
      const booking = Booking.create(validBookingProps({ userId: 'user-1' }));

      expect(booking.isOwnedBy('user-1')).toBe(true);
      expect(booking.isOwnedBy('user-2')).toBe(false);
    });
  });

  describe('cancel', () => {
    it('returns a cancelled copy stamped with the cancellation time', () => {
      const booking = Booking.create(validBookingProps());

      const cancelled = booking.cancel(LATER);

      expect(cancelled.status).toBe('cancelled');
      expect(cancelled.cancelledAt).toEqual(LATER);
      expect(cancelled.isCancelled()).toBe(true);
      expect(cancelled.totalPriceCents).toBe(booking.totalPriceCents);
    });

    it('leaves the original booking untouched', () => {
      const booking = Booking.create(validBookingProps());

      booking.cancel(LATER);

      expect(booking.status).toBe('confirmed');
    });

    it('refuses to cancel twice, as BOOKING_ALREADY_CANCELLED', () => {
      const cancelled = Booking.create(validBookingProps()).cancel(LATER);

      expect(() => cancelled.cancel(LATER)).toThrow(ConflictError);
      expect(() => cancelled.cancel(LATER)).toThrow(
        expect.objectContaining({ code: 'BOOKING_ALREADY_CANCELLED' }),
      );
    });
  });
});
