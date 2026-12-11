import { beforeEach, describe, expect, it } from 'vitest';
import { Event } from '../../../src/domain/entities/event';
import { NotFoundError, ValidationError } from '../../../src/domain/errors';
import { EventService } from '../../../src/services/event.service';
import { NOW, validEventProps } from '../../support/event-fixtures';
import { FixedClock } from '../../support/fixed-clock';
import { InMemoryEventRepository } from '../../support/in-memory-event-repository';

describe('EventService.addSeats', () => {
  let eventRepository: InMemoryEventRepository;
  let service: EventService;

  beforeEach(async () => {
    eventRepository = new InMemoryEventRepository();
    service = new EventService({ eventRepository, clock: new FixedClock(NOW) });
    await eventRepository.create(
      Event.create(validEventProps({ id: 'rock', seatsAvailable: 200 })),
    );
  });

  it('adds the seats to those already available and returns the updated event', async () => {
    const event = await service.addSeats('rock', 50);

    expect(event.seatsAvailable).toBe(250);
    expect((await eventRepository.findById('rock'))?.seatsAvailable).toBe(250);
  });

  it('makes a sold-out event bookable again', async () => {
    await eventRepository.create(
      Event.create(validEventProps({ id: 'full', code: 'FULL-2027', seatsAvailable: 0 })),
    );

    const event = await service.addSeats('full', 1);

    expect(event.isSoldOut()).toBe(false);
  });

  it.each([0, -5, 1.5, Number.NaN])(
    'rejects %s seats with INVALID_SEAT_COUNT and leaves the count unchanged',
    async (seats) => {
      const attempt = service.addSeats('rock', seats);

      await expect(attempt).rejects.toThrow(ValidationError);
      await expect(attempt).rejects.toMatchObject({ code: 'INVALID_SEAT_COUNT' });
      expect((await eventRepository.findById('rock'))?.seatsAvailable).toBe(200);
    },
  );

  it('reports EVENT_NOT_FOUND for an unknown id', async () => {
    const attempt = service.addSeats('missing', 10);

    await expect(attempt).rejects.toThrow(NotFoundError);
    await expect(attempt).rejects.toMatchObject({ code: 'EVENT_NOT_FOUND' });
  });
});
