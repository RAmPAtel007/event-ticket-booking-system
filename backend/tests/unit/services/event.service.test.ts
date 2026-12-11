import { beforeEach, describe, expect, it } from 'vitest';
import { Event } from '../../../src/domain/entities/event';
import { BusinessRuleError, ConflictError, ValidationError } from '../../../src/domain/errors';
import { EventCode } from '../../../src/domain/value-objects/event-code';
import { EventService, type CreateEventInput } from '../../../src/services/event.service';
import { NOW, daysFromNow, validEventProps } from '../../support/event-fixtures';
import { FixedClock } from '../../support/fixed-clock';
import { InMemoryEventRepository } from '../../support/in-memory-event-repository';

function validCreateInput(overrides: Partial<CreateEventInput> = {}): CreateEventInput {
  const { id, ...input } = validEventProps();
  return { ...input, ...overrides };
}

describe('EventService', () => {
  let eventRepository: InMemoryEventRepository;
  let service: EventService;

  beforeEach(() => {
    eventRepository = new InMemoryEventRepository();
    let nextId = 1;
    service = new EventService({
      eventRepository,
      clock: new FixedClock(NOW),
      generateId: () => `event-${nextId++}`,
    });
  });

  describe('createEvent', () => {
    it('creates the event with a new id and stores it', async () => {
      const event = await service.createEvent(validCreateInput());

      expect(event.id).toBe('event-1');
      expect(event.code.value).toBe('ROCK-2027');
      expect(await eventRepository.findByCode(EventCode.create('ROCK-2027'))).toBe(event);
    });

    it('rejects a code that is already used, whatever its letter case', async () => {
      await service.createEvent(validCreateInput({ code: 'ROCK-2027' }));

      const attempt = service.createEvent(validCreateInput({ code: 'rock-2027', name: 'Copy' }));

      await expect(attempt).rejects.toThrow(ConflictError);
      await expect(attempt).rejects.toMatchObject({ code: 'EVENT_CODE_TAKEN' });
      expect(eventRepository.all()).toHaveLength(1);
    });

    it.each([
      { when: 'in the past', startsAt: daysFromNow(-1) },
      { when: 'exactly now', startsAt: NOW },
    ])('rejects an event that starts $when', async ({ startsAt }) => {
      const attempt = service.createEvent(validCreateInput({ startsAt }));

      await expect(attempt).rejects.toThrow(BusinessRuleError);
      await expect(attempt).rejects.toMatchObject({ code: 'EVENT_START_IN_PAST' });
      expect(eventRepository.all()).toHaveLength(0);
    });

    it('stores nothing when the details break an event invariant', async () => {
      const attempt = service.createEvent(validCreateInput({ seatsAvailable: -5 }));

      await expect(attempt).rejects.toThrow(ValidationError);
      expect(eventRepository.all()).toHaveLength(0);
    });
  });

  describe('listUpcomingEvents', () => {
    async function storeEvent(code: string, startsAt: Date, seatsAvailable = 100) {
      await eventRepository.create(
        Event.create(validEventProps({ id: code, code, startsAt, seatsAvailable })),
      );
    }

    it('returns only events that have not started yet, soonest first', async () => {
      await storeEvent('LATER', daysFromNow(3));
      await storeEvent('PAST', daysFromNow(-1));
      await storeEvent('STARTING-NOW', NOW);
      await storeEvent('SOONER', daysFromNow(1));

      const events = await service.listUpcomingEvents();

      expect(events.map((event) => event.code.value)).toEqual(['SOONER', 'LATER']);
    });

    it('still lists upcoming events that are sold out', async () => {
      await storeEvent('SOLD-OUT', daysFromNow(2), 0);

      const events = await service.listUpcomingEvents();

      expect(events.map((event) => event.code.value)).toEqual(['SOLD-OUT']);
    });

    it('returns an empty list when nothing is coming up', async () => {
      await storeEvent('PAST', daysFromNow(-1));

      expect(await service.listUpcomingEvents()).toEqual([]);
    });
  });
});
