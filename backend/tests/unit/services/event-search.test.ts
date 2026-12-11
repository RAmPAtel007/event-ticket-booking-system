import { beforeEach, describe, expect, it } from 'vitest';
import { ValidationError } from '../../../src/domain/errors';
import type { EventSearchCriteria } from '../../../src/domain/repositories/event-repository';
import { EventService } from '../../../src/services/event.service';
import { NOW, daysFromNow } from '../../support/event-fixtures';
import { FixedClock } from '../../support/fixed-clock';
import { InMemoryEventRepository } from '../../support/in-memory-event-repository';
import { storeSearchCatalogue } from '../../support/search-fixtures';

describe('EventService.searchEvents', () => {
  let service: EventService;

  beforeEach(async () => {
    const eventRepository = new InMemoryEventRepository();
    await storeSearchCatalogue(eventRepository);
    service = new EventService({ eventRepository, clock: new FixedClock(NOW) });
  });

  async function codesFor(criteria: EventSearchCriteria): Promise<string[]> {
    const events = await service.searchEvents(criteria);
    return events.map((event) => event.code.value);
  }

  it('returns all upcoming events, soonest first, when no criteria are given', async () => {
    expect(await codesFor({})).toEqual(['ROCK-MUM', 'JAZZ-PUNE', 'TECH-CONF']);
  });

  it('matches part of the name, ignoring letter case', async () => {
    expect(await codesFor({ name: 'rOCk' })).toEqual(['ROCK-MUM']);
  });

  it('matches part of the venue, ignoring letter case', async () => {
    expect(await codesFor({ venue: 'nsci' })).toEqual(['ROCK-MUM', 'TECH-CONF']);
  });

  it('filters by category', async () => {
    expect(await codesFor({ category: 'conference' })).toEqual(['TECH-CONF']);
  });

  it('filters by start date range, including both ends', async () => {
    expect(await codesFor({ startsFrom: daysFromNow(5), startsTo: daysFromNow(10) })).toEqual([
      'ROCK-MUM',
      'JAZZ-PUNE',
    ]);
  });

  it('filters by price range, including both ends', async () => {
    expect(await codesFor({ minPriceCents: 80_000, maxPriceCents: 150_000 })).toEqual([
      'ROCK-MUM',
      'JAZZ-PUNE',
    ]);
  });

  it('finds free events with a maximum price of zero', async () => {
    expect(await codesFor({ maxPriceCents: 0 })).toEqual(['TECH-CONF']);
  });

  it('requires every given criterion to match', async () => {
    expect(await codesFor({ venue: 'nsci', category: 'concert' })).toEqual(['ROCK-MUM']);
  });

  it('never returns events that have already started, even inside the date range', async () => {
    expect(await codesFor({ name: 'rock', startsFrom: daysFromNow(-30) })).toEqual(['ROCK-MUM']);
  });

  it('rejects a date range that ends before it starts', async () => {
    const attempt = service.searchEvents({ startsFrom: daysFromNow(10), startsTo: daysFromNow(5) });

    await expect(attempt).rejects.toThrow(ValidationError);
    await expect(attempt).rejects.toMatchObject({ code: 'INVALID_DATE_RANGE' });
  });

  it('rejects a price range whose minimum is above its maximum', async () => {
    const attempt = service.searchEvents({ minPriceCents: 500, maxPriceCents: 100 });

    await expect(attempt).rejects.toThrow(ValidationError);
    await expect(attempt).rejects.toMatchObject({ code: 'INVALID_PRICE_RANGE' });
  });
});
