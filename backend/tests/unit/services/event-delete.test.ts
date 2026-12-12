import { beforeEach, describe, expect, it } from 'vitest';
import { Booking } from '../../../src/domain/entities/booking';
import { Event } from '../../../src/domain/entities/event';
import { ConflictError, NotFoundError } from '../../../src/domain/errors';
import { EventService } from '../../../src/services/event.service';
import { validBookingProps } from '../../support/booking-fixtures';
import { NOW, validEventProps } from '../../support/event-fixtures';
import { FixedClock } from '../../support/fixed-clock';
import { InMemoryBookingRepository } from '../../support/in-memory-booking-repository';
import { InMemoryEventRepository } from '../../support/in-memory-event-repository';

describe('EventService.deleteEvent', () => {
  let eventRepository: InMemoryEventRepository;
  let service: EventService;

  beforeEach(async () => {
    eventRepository = new InMemoryEventRepository();
    service = new EventService({ eventRepository, clock: new FixedClock(NOW) });
    await eventRepository.create(Event.create(validEventProps({ id: 'rock' })));
  });

  it.each(['confirmed', 'cancelled'])(
    'refuses to delete an event with a %s booking as EVENT_HAS_BOOKINGS, keeping it',
    async (status) => {
      const bookings = new InMemoryBookingRepository();
      eventRepository.linkBookings(bookings);
      const booking = Booking.create(validBookingProps({ eventId: 'rock' }));
      await bookings.create(status === 'cancelled' ? booking.cancel(NOW) : booking);

      const attempt = service.deleteEvent('rock');

      await expect(attempt).rejects.toThrow(ConflictError);
      await expect(attempt).rejects.toMatchObject({ code: 'EVENT_HAS_BOOKINGS' });
      expect(await eventRepository.findById('rock')).toBeDefined();
    },
  );

  it('removes the event', async () => {
    await service.deleteEvent('rock');

    expect(await eventRepository.findById('rock')).toBeUndefined();
  });

  it('reports EVENT_NOT_FOUND for an unknown id', async () => {
    const attempt = service.deleteEvent('missing');

    await expect(attempt).rejects.toThrow(NotFoundError);
    await expect(attempt).rejects.toMatchObject({ code: 'EVENT_NOT_FOUND' });
  });

  it('reports EVENT_NOT_FOUND when the event is removed twice', async () => {
    await service.deleteEvent('rock');

    await expect(service.deleteEvent('rock')).rejects.toThrow(NotFoundError);
  });
});
