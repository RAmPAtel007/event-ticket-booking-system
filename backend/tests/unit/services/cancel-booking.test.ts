import { beforeEach, describe, expect, it } from 'vitest';
import { Event } from '../../../src/domain/entities/event';
import { BusinessRuleError, ConflictError, NotFoundError } from '../../../src/domain/errors';
import type { AuthenticatedUser } from '../../../src/domain/value-objects/user-role';
import { BookingService } from '../../../src/services/booking.service';
import { NOW, ONE_DAY_MS, validEventProps } from '../../support/event-fixtures';
import { FixedClock } from '../../support/fixed-clock';
import { InMemoryBookingRepository } from '../../support/in-memory-booking-repository';
import { InMemoryEventRepository } from '../../support/in-memory-event-repository';
import { InMemoryUnitOfWork } from '../../support/in-memory-unit-of-work';

const ASHA: AuthenticatedUser = { id: 'user-1', role: 'user' };
const RAVI: AuthenticatedUser = { id: 'user-2', role: 'user' };
const ADMIN: AuthenticatedUser = { id: 'admin-1', role: 'admin' };
const LATER = new Date(NOW.getTime() + ONE_DAY_MS);

describe('BookingService.cancelBooking', () => {
  let events: InMemoryEventRepository;
  let bookings: InMemoryBookingRepository;
  let clock: FixedClock;
  let service: BookingService;

  async function seatsLeft(): Promise<number | undefined> {
    return (await events.findById('rock'))?.seatsAvailable;
  }

  async function storedStatus(): Promise<string | undefined> {
    return (await bookings.findById('booking-1'))?.status;
  }

  beforeEach(async () => {
    events = new InMemoryEventRepository();
    bookings = new InMemoryBookingRepository();
    clock = new FixedClock(NOW);
    service = new BookingService({
      unitOfWork: new InMemoryUnitOfWork(events, bookings),
      clock,
      generateId: () => 'booking-1',
    });
    // Starts 30 days after NOW.
    await events.create(Event.create(validEventProps({ id: 'rock', seatsAvailable: 10 })));
    await service.bookTickets(ASHA, 'rock', 3);
    clock.setTo(LATER);
  });

  it('cancels the booking, stamps the time and gives the seats back', async () => {
    const cancelled = await service.cancelBooking(ASHA, 'booking-1');

    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.cancelledAt).toEqual(LATER);
    expect(await storedStatus()).toBe('cancelled');
    expect(await seatsLeft()).toBe(10);
  });

  it.each([
    ['another user', RAVI],
    ['an admin', ADMIN],
  ])(
    "hides someone else's booking from %s as BOOKING_NOT_FOUND, changing nothing",
    async (_label, intruder) => {
      const attempt = service.cancelBooking(intruder, 'booking-1');

      await expect(attempt).rejects.toThrow(NotFoundError);
      await expect(attempt).rejects.toMatchObject({ code: 'BOOKING_NOT_FOUND' });
      expect(await storedStatus()).toBe('confirmed');
      expect(await seatsLeft()).toBe(7);
    },
  );

  it.each(['missing', 'not-a-uuid'])('reports BOOKING_NOT_FOUND for the id %j', async (id) => {
    await expect(service.cancelBooking(ASHA, id)).rejects.toMatchObject({
      code: 'BOOKING_NOT_FOUND',
    });
  });

  it('refuses a second cancellation as BOOKING_ALREADY_CANCELLED, returning seats only once', async () => {
    await service.cancelBooking(ASHA, 'booking-1');

    const again = service.cancelBooking(ASHA, 'booking-1');

    await expect(again).rejects.toThrow(ConflictError);
    await expect(again).rejects.toMatchObject({ code: 'BOOKING_ALREADY_CANCELLED' });
    expect(await seatsLeft()).toBe(10);
  });

  it('refuses once the event has started, as EVENT_ALREADY_STARTED', async () => {
    clock.setTo(new Date(NOW.getTime() + 30 * ONE_DAY_MS));

    const attempt = service.cancelBooking(ASHA, 'booking-1');

    await expect(attempt).rejects.toThrow(BusinessRuleError);
    await expect(attempt).rejects.toMatchObject({ code: 'EVENT_ALREADY_STARTED' });
    expect(await storedStatus()).toBe('confirmed');
    expect(await seatsLeft()).toBe(7);
  });

  it('undoes the cancellation if the seats cannot be given back', async () => {
    events.addSeats = async () => {
      throw new Error('connection lost');
    };

    await expect(service.cancelBooking(ASHA, 'booking-1')).rejects.toThrow('connection lost');
    expect(await storedStatus()).toBe('confirmed');
  });

  it('returns no seats when a concurrent request cancelled the booking first', async () => {
    // Simulates losing the race: the conditional update finds the booking already cancelled.
    bookings.markCancelled = async () => undefined;

    await expect(service.cancelBooking(ASHA, 'booking-1')).rejects.toMatchObject({
      code: 'BOOKING_ALREADY_CANCELLED',
    });
    expect(await seatsLeft()).toBe(7);
  });
});
