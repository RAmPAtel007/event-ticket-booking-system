import type { Event } from '../entities/event';
import type { EventCategory } from '../value-objects/event-category';
import type { EventCode } from '../value-objects/event-code';

/** Every given criterion must match. Text matches are partial and case-insensitive. */
export interface EventSearchCriteria {
  name?: string;
  venue?: string;
  category?: EventCategory;
  /** Inclusive. */
  startsFrom?: Date;
  /** Inclusive. */
  startsTo?: Date;
  /** Inclusive. */
  minPriceCents?: number;
  /** Inclusive. */
  maxPriceCents?: number;
}

/**
 * Persistence contract for events. The service layer depends only on this interface;
 * the PostgreSQL implementation lives in src/repositories.
 */
export interface EventRepository {
  create(event: Event): Promise<void>;
  findByCode(code: EventCode): Promise<Event | undefined>;
  /** Events starting strictly after `now`, soonest first (ties broken by code). */
  findUpcoming(now: Date): Promise<Event[]>;
  /** Upcoming events (as in findUpcoming) that match all the criteria, in the same order. */
  search(criteria: EventSearchCriteria, now: Date): Promise<Event[]>;
}
