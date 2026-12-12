import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { toEventResponse } from '../../src/controllers/event.presenter';
import { type CreateEventProps, Event } from '../../src/domain/entities/event';
import { ConflictError } from '../../src/domain/errors';
import type {
  EventRepository,
  EventSearchCriteria,
} from '../../src/domain/repositories/event-repository';
import { EventCode } from '../../src/domain/value-objects/event-code';
import { NOW, daysFromNow, validEventProps } from '../support/event-fixtures';
import { SEARCH_CATALOGUE } from '../support/search-fixtures';

/** Returns a repository with nothing stored in it. */
export type EventRepositoryFactory = () => Promise<EventRepository>;

function newEvent(overrides: Partial<CreateEventProps> = {}): Event {
  return Event.create(validEventProps({ id: randomUUID(), ...overrides }));
}

/** A plain, comparable view of an event (every field, dates as ISO strings). */
function view(event: Event | undefined) {
  return event && toEventResponse(event);
}

/**
 * The behaviour every EventRepository must have. Run against the in-memory fake and the
 * PostgreSQL implementation, so the fake the service tests rely on cannot drift from reality.
 */
export function eventRepositoryContract(makeEmptyRepository: EventRepositoryFactory): void {
  let repository: EventRepository;

  beforeEach(async () => {
    repository = await makeEmptyRepository();
  });

  describe('create and findById', () => {
    it('stores an event and finds it again with every field intact', async () => {
      const event = newEvent();

      await repository.create(event);

      expect(view(await repository.findById(event.id))).toEqual(view(event));
    });

    it('returns undefined for an unknown id', async () => {
      expect(await repository.findById(randomUUID())).toBeUndefined();
    });

    it('returns undefined for an id that is not a UUID', async () => {
      expect(await repository.findById('not-a-uuid')).toBeUndefined();
    });

    it('rejects a second event with the same code as EVENT_CODE_TAKEN', async () => {
      await repository.create(newEvent({ code: 'ROCK-2027' }));

      const attempt = repository.create(newEvent({ code: 'ROCK-2027' }));

      await expect(attempt).rejects.toThrow(ConflictError);
      await expect(attempt).rejects.toMatchObject({ code: 'EVENT_CODE_TAKEN' });
    });
  });

  describe('findByCode', () => {
    it('finds the event holding the code', async () => {
      const event = newEvent({ code: 'JAZZ-2027' });
      await repository.create(event);

      const found = await repository.findByCode(EventCode.create('JAZZ-2027'));

      expect(found?.id).toBe(event.id);
    });

    it('returns undefined when no event holds the code', async () => {
      expect(await repository.findByCode(EventCode.create('NOPE-2027'))).toBeUndefined();
    });
  });

  describe('updateDetails', () => {
    it('saves the new details and returns the event as stored', async () => {
      const event = newEvent();
      await repository.create(event);
      const edited = event.withDetails({
        code: 'ROCK-2028',
        name: 'Rock Night Encore',
        venue: 'Jio World Garden, Mumbai',
        category: 'other',
        startsAt: daysFromNow(60),
        priceCents: 99_900,
      });

      const saved = await repository.updateDetails(edited);

      expect(view(saved)).toEqual(view(edited));
      expect(view(await repository.findById(event.id))).toEqual(view(edited));
    });

    it('keeps the stored seat count, whatever the given event says', async () => {
      const event = newEvent({ seatsAvailable: 200 });
      await repository.create(event);
      const staleCopy = Event.create(validEventProps({ id: event.id, seatsAvailable: 999 }));

      const saved = await repository.updateDetails(staleCopy);

      expect(saved?.seatsAvailable).toBe(200);
      expect((await repository.findById(event.id))?.seatsAvailable).toBe(200);
    });

    it('returns undefined for an unknown id', async () => {
      expect(await repository.updateDetails(newEvent())).toBeUndefined();
    });

    it('returns undefined for an id that is not a UUID', async () => {
      expect(await repository.updateDetails(newEvent({ id: 'not-a-uuid' }))).toBeUndefined();
    });

    it('rejects taking a code another event already holds as EVENT_CODE_TAKEN', async () => {
      await repository.create(newEvent({ code: 'TAKEN-2027' }));
      const event = newEvent({ code: 'MINE-2027' });
      await repository.create(event);

      const attempt = repository.updateDetails(
        event.withDetails({ ...validEventProps(), code: 'TAKEN-2027' }),
      );

      await expect(attempt).rejects.toThrow(ConflictError);
      await expect(attempt).rejects.toMatchObject({ code: 'EVENT_CODE_TAKEN' });
    });
  });

  describe('addSeats', () => {
    it('adds to the stored seat count and returns the event as stored', async () => {
      const event = newEvent({ seatsAvailable: 200 });
      await repository.create(event);

      const updated = await repository.addSeats(event.id, 25);

      expect(updated?.seatsAvailable).toBe(225);
      expect((await repository.findById(event.id))?.seatsAvailable).toBe(225);
    });

    it('returns undefined for an unknown id', async () => {
      expect(await repository.addSeats(randomUUID(), 5)).toBeUndefined();
    });

    it('returns undefined for an id that is not a UUID', async () => {
      expect(await repository.addSeats('not-a-uuid', 5)).toBeUndefined();
    });
  });

  describe('reserveSeats', () => {
    it('takes the seats and returns the event as now stored', async () => {
      const event = newEvent({ seatsAvailable: 10 });
      await repository.create(event);

      const reserved = await repository.reserveSeats(event.id, 4, NOW);

      expect(reserved?.seatsAvailable).toBe(6);
      expect((await repository.findById(event.id))?.seatsAvailable).toBe(6);
    });

    it('can take every remaining seat', async () => {
      const event = newEvent({ seatsAvailable: 3 });
      await repository.create(event);

      expect((await repository.reserveSeats(event.id, 3, NOW))?.seatsAvailable).toBe(0);
    });

    it.each([
      ['more seats than are left', { seatsAvailable: 3 }, 4],
      ['any seat of a sold-out event', { seatsAvailable: 0 }, 1],
      ['seats for an event starting right now', { startsAt: NOW }, 1],
      ['seats for a past event', { startsAt: daysFromNow(-1) }, 1],
    ])('refuses %s, changing nothing', async (_label, overrides, tickets) => {
      const event = newEvent(overrides);
      await repository.create(event);

      expect(await repository.reserveSeats(event.id, tickets, NOW)).toBeUndefined();
      expect((await repository.findById(event.id))?.seatsAvailable).toBe(event.seatsAvailable);
    });

    it('returns undefined for an unknown id', async () => {
      expect(await repository.reserveSeats(randomUUID(), 1, NOW)).toBeUndefined();
    });

    it('returns undefined for an id that is not a UUID', async () => {
      expect(await repository.reserveSeats('not-a-uuid', 1, NOW)).toBeUndefined();
    });
  });

  describe('findByIds', () => {
    it('returns the events with the given ids, ignoring unknown and malformed ones', async () => {
      const rock = newEvent({ code: 'ROCK-1' });
      const jazz = newEvent({ code: 'JAZZ-1' });
      const unasked = newEvent({ code: 'OTHER-1' });
      for (const event of [rock, jazz, unasked]) await repository.create(event);

      const found = await repository.findByIds([jazz.id, rock.id, randomUUID(), 'not-a-uuid']);

      expect(found.map((event) => event.id).sort()).toEqual([jazz.id, rock.id].sort());
    });

    it('returns an empty list when asked for no ids', async () => {
      expect(await repository.findByIds([])).toEqual([]);
    });
  });

  describe('remove', () => {
    it('removes the event and reports true', async () => {
      const event = newEvent();
      await repository.create(event);

      expect(await repository.remove(event.id)).toBe(true);
      expect(await repository.findById(event.id)).toBeUndefined();
    });

    it('reports false for an unknown id', async () => {
      expect(await repository.remove(randomUUID())).toBe(false);
    });

    it('reports false for an id that is not a UUID', async () => {
      expect(await repository.remove('not-a-uuid')).toBe(false);
    });
  });

  describe('findUpcoming', () => {
    it('returns only events starting after now, soonest first, ties ordered by code', async () => {
      const later = newEvent({ code: 'LATER-1', startsAt: daysFromNow(10) });
      const tieB = newEvent({ code: 'TIE-B', startsAt: daysFromNow(5) });
      const tieA = newEvent({ code: 'TIE-A', startsAt: daysFromNow(5) });
      const startingNow = newEvent({ code: 'NOW-1', startsAt: NOW });
      const past = newEvent({ code: 'PAST-1', startsAt: daysFromNow(-1) });
      for (const event of [later, tieB, tieA, startingNow, past]) await repository.create(event);

      const upcoming = await repository.findUpcoming(NOW);

      expect(upcoming.map((event) => event.code.value)).toEqual(['TIE-A', 'TIE-B', 'LATER-1']);
    });
  });

  describe('search', () => {
    async function storeCatalogue(): Promise<void> {
      for (const props of SEARCH_CATALOGUE) await repository.create(newEvent(props));
    }

    async function codesFound(criteria: EventSearchCriteria): Promise<string[]> {
      const events = await repository.search(criteria, NOW);
      return events.map((event) => event.code.value);
    }

    it('returns every upcoming event, soonest first, when no criteria are given', async () => {
      await storeCatalogue();

      expect(await codesFound({})).toEqual(['ROCK-MUM', 'JAZZ-PUNE', 'TECH-CONF']);
    });

    it('matches part of the name, ignoring case', async () => {
      await storeCatalogue();

      expect(await codesFound({ name: 'rOcK' })).toEqual(['ROCK-MUM']);
    });

    it('matches part of the venue, ignoring case', async () => {
      await storeCatalogue();

      expect(await codesFound({ venue: 'nsci' })).toEqual(['ROCK-MUM', 'TECH-CONF']);
    });

    it('matches the exact category', async () => {
      await storeCatalogue();

      expect(await codesFound({ category: 'conference' })).toEqual(['TECH-CONF']);
    });

    it('includes both ends of the date range', async () => {
      await storeCatalogue();

      expect(await codesFound({ startsFrom: daysFromNow(5), startsTo: daysFromNow(10) })).toEqual([
        'ROCK-MUM',
        'JAZZ-PUNE',
      ]);
    });

    it('includes both ends of the price range', async () => {
      await storeCatalogue();

      expect(await codesFound({ minPriceCents: 0, maxPriceCents: 80_000 })).toEqual([
        'JAZZ-PUNE',
        'TECH-CONF',
      ]);
    });

    it('requires every given criterion to match', async () => {
      await storeCatalogue();

      expect(await codesFound({ venue: 'mumbai', category: 'concert' })).toEqual(['ROCK-MUM']);
    });

    it.each([
      ['%', '100% Rock', 'Rock 100'],
      ['n_M', 'Open_Mic', 'Open Mic'],
      ['\\', 'Back\\slash Fest', 'Backslash Fest'],
    ])('treats %s in the search text literally', async (text, matching, notMatching) => {
      await repository.create(newEvent({ code: 'MATCH-1', name: matching }));
      await repository.create(newEvent({ code: 'OTHER-1', name: notMatching }));

      expect(await codesFound({ name: text })).toEqual(['MATCH-1']);
    });
  });
}
