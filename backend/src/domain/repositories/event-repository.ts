import type { Event } from '../entities/event';
import type { EventCode } from '../value-objects/event-code';

/**
 * Persistence contract for events. The service layer depends only on this interface;
 * the PostgreSQL implementation lives in src/repositories.
 */
export interface EventRepository {
  create(event: Event): Promise<void>;
  findByCode(code: EventCode): Promise<Event | undefined>;
  /** Events starting strictly after `now`, soonest first (ties broken by code). */
  findUpcoming(now: Date): Promise<Event[]>;
}
