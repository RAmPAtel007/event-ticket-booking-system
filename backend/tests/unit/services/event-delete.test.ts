import { beforeEach, describe, expect, it } from 'vitest';
import { Event } from '../../../src/domain/entities/event';
import { NotFoundError } from '../../../src/domain/errors';
import { EventService } from '../../../src/services/event.service';
import { NOW, validEventProps } from '../../support/event-fixtures';
import { FixedClock } from '../../support/fixed-clock';
import { InMemoryEventRepository } from '../../support/in-memory-event-repository';

describe('EventService.deleteEvent', () => {
  let eventRepository: InMemoryEventRepository;
  let service: EventService;

  beforeEach(async () => {
    eventRepository = new InMemoryEventRepository();
    service = new EventService({ eventRepository, clock: new FixedClock(NOW) });
    await eventRepository.create(Event.create(validEventProps({ id: 'rock' })));
  });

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
