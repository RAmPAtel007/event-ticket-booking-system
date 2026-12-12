import { Event } from '../../src/domain/entities/event';
import { eventCodeTaken, eventHasBookings } from '../../src/domain/errors';
import type {
  EventRepository,
  EventSearchCriteria,
} from '../../src/domain/repositories/event-repository';
import type { EventCode } from '../../src/domain/value-objects/event-code';
import type { InMemoryBookingRepository } from './in-memory-booking-repository';

function containsIgnoringCase(text: string, fragment: string | undefined): boolean {
  return fragment === undefined || text.toLowerCase().includes(fragment.toLowerCase());
}

/** Byte-wise order, like PostgreSQL's ORDER BY ... COLLATE "C" (unaffected by locale). */
function compareCodePoints(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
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
  private events = new Map<string, Event>();
  private bookings: InMemoryBookingRepository | undefined;

  /** Lets remove() see bookings, as the database's foreign key does. */
  linkBookings(bookings: InMemoryBookingRepository): void {
    this.bookings = bookings;
  }

  /** Lets InMemoryUnitOfWork undo a failed transaction. */
  snapshot(): () => void {
    const saved = new Map(this.events);
    return () => {
      this.events = saved;
    };
  }

  async create(event: Event): Promise<void> {
    await this.assertCodeFree(event);
    this.events.set(event.id, event);
  }

  async findById(id: string): Promise<Event | undefined> {
    return this.events.get(id);
  }

  async findByIds(ids: readonly string[]): Promise<Event[]> {
    return ids.flatMap((id) => this.events.get(id) ?? []);
  }

  async updateDetails(event: Event): Promise<Event | undefined> {
    const stored = this.events.get(event.id);
    if (!stored) return undefined;
    await this.assertCodeFree(event);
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

  async reserveSeats(id: string, tickets: number, now: Date): Promise<Event | undefined> {
    const stored = this.events.get(id);
    if (!stored || stored.hasStarted(now) || stored.seatsAvailable < tickets) return undefined;
    return this.addSeats(id, -tickets);
  }

  async remove(id: string): Promise<boolean> {
    // Mirrors the database's ON DELETE RESTRICT foreign key from bookings.
    if (this.bookings?.all().some((booking) => booking.eventId === id)) {
      throw eventHasBookings();
    }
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
          a.startsAt.getTime() - b.startsAt.getTime() ||
          compareCodePoints(a.code.value, b.code.value),
      );
  }

  async search(criteria: EventSearchCriteria, now: Date): Promise<Event[]> {
    const upcoming = await this.findUpcoming(now);
    return upcoming.filter((event) => matches(event, criteria));
  }

  /** Mirrors the database's unique constraint on the event code. */
  private async assertCodeFree(event: Event): Promise<void> {
    const holder = await this.findByCode(event.code);
    if (holder && holder.id !== event.id) throw eventCodeTaken(event.code.value);
  }

  /** Test helper: everything currently stored. */
  all(): Event[] {
    return [...this.events.values()];
  }
}
