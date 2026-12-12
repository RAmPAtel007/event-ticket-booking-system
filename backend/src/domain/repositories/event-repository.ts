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
  findById(id: string): Promise<Event | undefined>;
  /** The events with these ids, in no particular order; unknown ids are skipped. */
  findByIds(ids: readonly string[]): Promise<Event[]>;
  /**
   * Saves every detail except the seat count, which a concurrent booking may be
   * changing at the same moment. Returns the event as now stored, or undefined
   * if it no longer exists.
   */
  updateDetails(event: Event): Promise<Event | undefined>;
  /**
   * Increases the seat count in one atomic step (never read-then-write), so it is safe
   * alongside concurrent bookings. Returns the event as now stored, or undefined if it
   * does not exist.
   */
  addSeats(id: string, seats: number): Promise<Event | undefined>;
  /**
   * Takes `tickets` seats in one atomic step, and only if the event exists, has not started
   * by `now` and has that many seats left, so two bookings can never oversell it.
   * Returns the event as now stored, or undefined if nothing was changed.
   */
  reserveSeats(id: string, tickets: number, now: Date): Promise<Event | undefined>;
  /** Removes the event. Returns false if there was no such event. */
  remove(id: string): Promise<boolean>;
  findByCode(code: EventCode): Promise<Event | undefined>;
  /** Events starting strictly after `now`, soonest first (ties broken by code). */
  findUpcoming(now: Date): Promise<Event[]>;
  /** Upcoming events (as in findUpcoming) that match all the criteria, in the same order. */
  search(criteria: EventSearchCriteria, now: Date): Promise<Event[]>;
}
