import { beforeEach, describe, expect, it } from 'vitest';
import { Event } from '../../../src/domain/entities/event';
import { BusinessRuleError, NotFoundError, ValidationError } from '../../../src/domain/errors';
import type { AuthenticatedUser } from '../../../src/domain/value-objects/user-role';
import { BookingService } from '../../../src/services/booking.service';
import { NOW, daysFromNow, validEventProps } from '../../support/event-fixtures';
import { FixedClock } from '../../support/fixed-clock';
import { InMemoryBookingRepository } from '../../support/in-memory-booking-repository';
import { InMemoryEventRepository } from '../../support/in-memory-event-repository';
import { InMemoryUnitOfWork } from '../../support/in-memory-unit-of-work';

const ASHA: AuthenticatedUser = { id: 'user-1', role: 'user' };

describe('BookingService.bookTickets', () => {
  let events: InMemoryEventRepository;
  let bookings: InMemoryBookingRepository;
  let service: BookingService;

  async function seatsLeft(eventId = 'rock'): Promise<number | undefined> {
    return (await events.findById(eventId))?.seatsAvailable;
  }

  beforeEach(async () => {
    events = new InMemoryEventRepository();
    bookings = new InMemoryBookingRepository();
    service = new BookingService({
      unitOfWork: new InMemoryUnitOfWork(events, bookings),
      clock: new FixedClock(NOW),
      generateId: () => 'booking-1',
    });
    await events.create(
      Event.create(validEventProps({ id: 'rock', seatsAvailable: 10, priceCents: 150_000 })),
    );
  });

  it('confirms a booking at the current price and takes the seats', async () => {
    const booking = await service.bookTickets(ASHA, 'rock', 3);

    expect(booking.id).toBe('booking-1');
    expect(booking.userId).toBe('user-1');
    expect(booking.eventId).toBe('rock');
    expect(booking.tickets).toBe(3);
    expect(booking.unitPriceCents).toBe(150_000);
    expect(booking.totalPriceCents).toBe(450_000);
    expect(booking.bookedAt).toEqual(NOW);
    expect(booking.status).toBe('confirmed');
    expect(await seatsLeft()).toBe(7);
    expect(bookings.all()).toHaveLength(1);
  });

  it('can take exactly the last seats, leaving the event sold out', async () => {
    await service.bookTickets(ASHA, 'rock', 10);

    expect(await seatsLeft()).toBe(0);
  });

  it('keeps the price paid when the event price changes later', async () => {
    await service.bookTickets(ASHA, 'rock', 1);
    await events.updateDetails(
      Event.create(validEventProps({ id: 'rock', seatsAvailable: 9, priceCents: 999_999 })),
    );

    expect((await events.findById('rock'))?.priceCents).toBe(999_999);
    expect(bookings.all()[0]?.unitPriceCents).toBe(150_000);
  });

  describe('when the booking is refused, nothing changes', () => {
    async function expectNothingChanged(): Promise<void> {
      expect(await seatsLeft()).toBe(10);
      expect(bookings.all()).toEqual([]);
    }

    it.each([0, -2, 1.5, Number.NaN])(
      'rejects %s tickets as INVALID_TICKET_COUNT',
      async (tickets) => {
        const attempt = service.bookTickets(ASHA, 'rock', tickets);

        await expect(attempt).rejects.toThrow(ValidationError);
        await expect(attempt).rejects.toMatchObject({ code: 'INVALID_TICKET_COUNT' });
        await expectNothingChanged();
      },
    );

    it('reports EVENT_NOT_FOUND for an unknown event', async () => {
      const attempt = service.bookTickets(ASHA, 'missing', 1);

      await expect(attempt).rejects.toThrow(NotFoundError);
      await expect(attempt).rejects.toMatchObject({ code: 'EVENT_NOT_FOUND' });
      await expectNothingChanged();
    });

    it('reports INSUFFICIENT_SEATS with the numbers when too few seats are left', async () => {
      const attempt = service.bookTickets(ASHA, 'rock', 11);

      await expect(attempt).rejects.toThrow(BusinessRuleError);
      await expect(attempt).rejects.toMatchObject({
        code: 'INSUFFICIENT_SEATS',
        details: { requested: 11, available: 10 },
      });
      await expectNothingChanged();
    });

    it('reports INSUFFICIENT_SEATS for a sold-out event', async () => {
      await events.create(
        Event.create(validEventProps({ id: 'full', code: 'FULL-2027', seatsAvailable: 0 })),
      );

      await expect(service.bookTickets(ASHA, 'full', 1)).rejects.toMatchObject({
        code: 'INSUFFICIENT_SEATS',
        details: { requested: 1, available: 0 },
      });
    });

    it.each([
      ['has already started', NOW],
      ['is over', daysFromNow(-1)],
    ])('reports EVENT_ALREADY_STARTED for an event that %s', async (_label, startsAt) => {
      await events.create(
        Event.create(validEventProps({ id: 'past', code: 'PAST-2027', startsAt })),
      );

      const attempt = service.bookTickets(ASHA, 'past', 1);

      await expect(attempt).rejects.toThrow(BusinessRuleError);
      await expect(attempt).rejects.toMatchObject({ code: 'EVENT_ALREADY_STARTED' });
      expect((await events.findById('past'))?.seatsAvailable).toBe(200);
    });

    it('gives the seats back if saving the booking fails', async () => {
      bookings.create = async () => {
        throw new Error('disk full');
      };

      await expect(service.bookTickets(ASHA, 'rock', 4)).rejects.toThrow('disk full');
      expect(await seatsLeft()).toBe(10);
    });

    it('rejects a booking whose total is too large to store, giving the seats back', async () => {
      await events.create(
        Event.create(
          validEventProps({
            id: 'gala',
            code: 'GALA-2027',
            priceCents: 100_000_000,
            seatsAvailable: 50,
          }),
        ),
      );

      await expect(service.bookTickets(ASHA, 'gala', 30)).rejects.toMatchObject({
        code: 'BOOKING_TOTAL_TOO_LARGE',
      });
      expect((await events.findById('gala'))?.seatsAvailable).toBe(50);
    });
  });
});
