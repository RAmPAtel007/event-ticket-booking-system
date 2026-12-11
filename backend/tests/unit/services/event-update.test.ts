import { beforeEach, describe, expect, it } from 'vitest';
import { Event } from '../../../src/domain/entities/event';
import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../../src/domain/errors';
import { EventService, type UpdateEventInput } from '../../../src/services/event.service';
import { NOW, daysFromNow, validEventProps } from '../../support/event-fixtures';
import { FixedClock } from '../../support/fixed-clock';
import { InMemoryEventRepository } from '../../support/in-memory-event-repository';

function updateInput(overrides: Partial<UpdateEventInput> = {}): UpdateEventInput {
  return {
    code: 'ROCK-2027',
    name: 'Rock Night (Extended)',
    venue: 'Jio World Garden, Mumbai',
    category: 'concert',
    startsAt: daysFromNow(45),
    priceCents: 175_000,
    ...overrides,
  };
}

describe('EventService.updateEvent', () => {
  let eventRepository: InMemoryEventRepository;
  let service: EventService;

  beforeEach(async () => {
    eventRepository = new InMemoryEventRepository();
    service = new EventService({ eventRepository, clock: new FixedClock(NOW) });
    await eventRepository.create(
      Event.create(validEventProps({ id: 'rock', code: 'ROCK-2027', seatsAvailable: 120 })),
    );
    await eventRepository.create(
      Event.create(validEventProps({ id: 'jazz', code: 'JAZZ-2027', name: 'Jazz Evening' })),
    );
  });

  it('saves the new details and returns the updated event', async () => {
    const updated = await service.updateEvent('rock', updateInput());

    expect(updated.name).toBe('Rock Night (Extended)');
    expect(updated.venue).toBe('Jio World Garden, Mumbai');
    expect(updated.priceCents).toBe(175_000);
    expect((await eventRepository.findById('rock'))?.name).toBe('Rock Night (Extended)');
  });

  it('never changes the seat count, which only bookings and add-seats may change', async () => {
    const updated = await service.updateEvent('rock', updateInput());

    expect(updated.seatsAvailable).toBe(120);
  });

  it('responds with EVENT_NOT_FOUND for an unknown id', async () => {
    const attempt = service.updateEvent('missing', updateInput());

    await expect(attempt).rejects.toThrow(NotFoundError);
    await expect(attempt).rejects.toMatchObject({ code: 'EVENT_NOT_FOUND' });
  });

  it('lets an event keep its own code, in any letter case', async () => {
    const updated = await service.updateEvent('rock', updateInput({ code: 'rock-2027' }));

    expect(updated.code.value).toBe('ROCK-2027');
  });

  it('rejects a code that belongs to another event and keeps the original details', async () => {
    const attempt = service.updateEvent('rock', updateInput({ code: 'jazz-2027' }));

    await expect(attempt).rejects.toThrow(ConflictError);
    await expect(attempt).rejects.toMatchObject({ code: 'EVENT_CODE_TAKEN' });
    expect((await eventRepository.findById('rock'))?.code.value).toBe('ROCK-2027');
  });

  it('rejects moving the event to a time that is not in the future', async () => {
    const attempt = service.updateEvent('rock', updateInput({ startsAt: daysFromNow(-1) }));

    await expect(attempt).rejects.toThrow(BusinessRuleError);
    await expect(attempt).rejects.toMatchObject({ code: 'EVENT_START_IN_PAST' });
  });

  it('keeps the original details when the new ones break an invariant', async () => {
    const attempt = service.updateEvent('rock', updateInput({ venue: '' }));

    await expect(attempt).rejects.toThrow(ValidationError);
    expect((await eventRepository.findById('rock'))?.venue).toBe('NSCI Dome, Mumbai');
  });
});
