import type { Event } from '../../src/domain/entities/event';
import type { EventRepository } from '../../src/domain/repositories/event-repository';
import type { EventCode } from '../../src/domain/value-objects/event-code';

/** Test double for EventRepository: same behaviour, stored in memory. */
export class InMemoryEventRepository implements EventRepository {
  private readonly events = new Map<string, Event>();

  async create(event: Event): Promise<void> {
    this.events.set(event.id, event);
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

  /** Test helper: everything currently stored. */
  all(): Event[] {
    return [...this.events.values()];
  }
}
