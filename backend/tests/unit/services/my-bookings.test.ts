import { beforeEach, describe, expect, it } from 'vitest';
import { Booking } from '../../../src/domain/entities/booking';
import { Event } from '../../../src/domain/entities/event';
import type { AuthenticatedUser } from '../../../src/domain/value-objects/user-role';
import { BookingService } from '../../../src/services/booking.service';
import { validBookingProps } from '../../support/booking-fixtures';
import { NOW, daysFromNow, validEventProps } from '../../support/event-fixtures';
import { FixedClock } from '../../support/fixed-clock';
import { InMemoryBookingRepository } from '../../support/in-memory-booking-repository';
import { InMemoryEventRepository } from '../../support/in-memory-event-repository';
import { InMemoryUnitOfWork } from '../../support/in-memory-unit-of-work';

const ASHA: AuthenticatedUser = { id: 'user-1', role: 'user' };
const RAVI: AuthenticatedUser = { id: 'user-2', role: 'user' };
const HOUR_MS = 60 * 60 * 1000;

describe('BookingService.listMyBookings', () => {
  let events: InMemoryEventRepository;
  let bookings: InMemoryBookingRepository;
  let clock: FixedClock;
  let service: BookingService;
  let nextId: number;

  beforeEach(async () => {
    events = new InMemoryEventRepository();
    bookings = new InMemoryBookingRepository();
    clock = new FixedClock(NOW);
    nextId = 0;
    service = new BookingService({
      unitOfWork: new InMemoryUnitOfWork(events, bookings),
      clock,
      generateId: () => `booking-${++nextId}`,
    });
    await events.create(Event.create(validEventProps({ id: 'rock', code: 'ROCK-2027' })));
    await events.create(
      Event.create(validEventProps({ id: 'jazz', code: 'JAZZ-2027', name: 'Jazz Evening' })),
    );
  });

  it("returns the user's bookings newest first, each with its event", async () => {
    await service.bookTickets(ASHA, 'rock', 1);
    clock.setTo(new Date(NOW.getTime() + HOUR_MS));
    await service.bookTickets(ASHA, 'jazz', 2);

    const mine = await service.listMyBookings(ASHA);

    expect(mine.map(({ booking }) => booking.id)).toEqual(['booking-2', 'booking-1']);
    expect(mine.map(({ event }) => event.name)).toEqual(['Jazz Evening', 'Rock Night']);
  });

  it("never includes another user's bookings", async () => {
    await service.bookTickets(RAVI, 'rock', 1);

    expect(await service.listMyBookings(ASHA)).toEqual([]);
  });

  it('says a confirmed booking for an upcoming event can still be cancelled', async () => {
    await service.bookTickets(ASHA, 'rock', 1);

    const [mine] = await service.listMyBookings(ASHA);

    expect(mine?.canCancel).toBe(true);
  });

  it('says a cancelled booking cannot be cancelled again', async () => {
    await bookings.create(
      Booking.create(validBookingProps({ userId: ASHA.id, eventId: 'rock' })).cancel(NOW),
    );

    const [mine] = await service.listMyBookings(ASHA);

    expect(mine?.canCancel).toBe(false);
  });

  it('says a booking for an event that has started can no longer be cancelled', async () => {
    await events.create(
      Event.create(validEventProps({ id: 'past', code: 'PAST-2027', startsAt: daysFromNow(-1) })),
    );
    await bookings.create(
      Booking.create(
        validBookingProps({ userId: ASHA.id, eventId: 'past', bookedAt: daysFromNow(-2) }),
      ),
    );

    const [mine] = await service.listMyBookings(ASHA);

    expect(mine?.canCancel).toBe(false);
  });
});
