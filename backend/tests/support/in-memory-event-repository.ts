import { Event } from '../../src/domain/entities/event';
import type {
  EventRepository,
  EventSearchCriteria,
} from '../../src/domain/repositories/event-repository';
import type { EventCode } from '../../src/domain/value-objects/event-code';

function containsIgnoringCase(text: string, fragment: string | undefined): boolean {
  return fragment === undefined || text.toLowerCase().includes(fragment.toLowerCase());
}

function matches(event: Event, criteria: EventSearchCriteria): boolean {
  const startsAt = event.startsAt.getTime();
  return (
    containsIgnoringCase(event.name, criteria.name) &&
    containsIgnoringCase(event.venue, criteria.venue) &&
    (criteria.category === undefined || event.category === criteria.category) &&
    (criteria.startsFrom === undefined || startsAt >= criteria.startsFrom.getTime()) &&
    (criteria.startsTo === undefined || startsAt <= criteria.startsTo.getTime()) &&
    (criteria.minPriceCents === undefined || event.priceCents >= criteria.minPriceCents) &&
    (criteria.maxPriceCents === undefined || event.priceCents <= criteria.maxPriceCents)
  );
}

/** Test double for EventRepository: same behaviour, stored in memory. */
export class InMemoryEventRepository implements EventRepository {
  private readonly events = new Map<string, Event>();

  async create(event: Event): Promise<void> {
    this.events.set(event.id, event);
  }

  async findById(id: string): Promise<Event | undefined> {
    return this.events.get(id);
  }

  async updateDetails(event: Event): Promise<Event | undefined> {
    const stored = this.events.get(event.id);
    if (!stored) return undefined;
    // Like the real repository, keep the stored seat count rather than the caller's.
    const updated = stored.withDetails({
      code: event.code.value,
      name: event.name,
      venue: event.venue,
      category: event.category,
      startsAt: event.startsAt,
      priceCents: event.priceCents,
    });
    this.events.set(event.id, updated);
    return updated;
  }

  async addSeats(id: string, seats: number): Promise<Event | undefined> {
    const stored = this.events.get(id);
    if (!stored) return undefined;
    const updated = Event.create({
      id: stored.id,
      code: stored.code.value,
      name: stored.name,
      venue: stored.venue,
      category: stored.category,
      startsAt: stored.startsAt,
      priceCents: stored.priceCents,
      seatsAvailable: stored.seatsAvailable + seats,
    });
    this.events.set(id, updated);
    return updated;
  }

  async remove(id: string): Promise<boolean> {
    return this.events.delete(id);
  }

  async findByCode(code: EventCode): Promise<Event | undefined> {
    return [...this.events.values()].find((event) => event.code.equals(code));
  }

  async findUpcoming(now: Date): Promise<Event[]> {
    return this.all()
      .filter((event) => !event.hasStarted(now))
      .sort(
        (a, b) =>
          a.startsAt.getTime() - b.startsAt.getTime() || a.code.value.localeCompare(b.code.value),
      );
  }

  async search(criteria: EventSearchCriteria, now: Date): Promise<Event[]> {
    const upcoming = await this.findUpcoming(now);
    return upcoming.filter((event) => matches(event, criteria));
  }

  /** Test helper: everything currently stored. */
  all(): Event[] {
    return [...this.events.values()];
  }
}
