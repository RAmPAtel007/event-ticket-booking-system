import { Event } from '../../src/domain/entities/event';
import type { EventRepository } from '../../src/domain/repositories/event-repository';
import { daysFromNow, validEventProps } from './event-fixtures';

/** A small, varied catalogue for search tests. OLD-ROCK has already happened. */
export const SEARCH_CATALOGUE = [
  {
    code: 'ROCK-MUM',
    name: 'Rock Night',
    venue: 'NSCI Dome, Mumbai',
    category: 'concert',
    startsAt: daysFromNow(5),
    priceCents: 150_000,
  },
  {
    code: 'JAZZ-PUNE',
    name: 'Jazz Evening',
    venue: 'Phoenix Arena, Pune',
    category: 'concert',
    startsAt: daysFromNow(10),
    priceCents: 80_000,
  },
  {
    code: 'TECH-CONF',
    name: 'Tech Summit',
    venue: 'NSCI Dome, Mumbai',
    category: 'conference',
    startsAt: daysFromNow(20),
    priceCents: 0,
  },
  {
    code: 'OLD-ROCK',
    name: 'Rock Legends',
    venue: 'NSCI Dome, Mumbai',
    category: 'concert',
    startsAt: daysFromNow(-1),
    priceCents: 100_000,
  },
];

export async function storeSearchCatalogue(repository: EventRepository): Promise<void> {
  for (const props of SEARCH_CATALOGUE) {
    await repository.create(Event.create(validEventProps({ id: props.code, ...props })));
  }
}
