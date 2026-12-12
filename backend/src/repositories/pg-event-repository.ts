import { isPostgresError, isReferencedRowError, PG_UNIQUE_VIOLATION } from '../db/postgres-errors';
import type { Queryable } from '../db/queryable';
import { isUuid } from '../db/uuid';
import { Event } from '../domain/entities/event';
import { eventCodeTaken, eventHasBookings } from '../domain/errors';
import type { EventRepository, EventSearchCriteria } from '../domain/repositories/event-repository';
import type { EventCode } from '../domain/value-objects/event-code';

interface EventRow {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: Date;
  price_cents: number;
  seats_available: number;
}

const COLUMNS = 'id, code, name, venue, category, starts_at, price_cents, seats_available';
/** "C" collation orders codes byte by byte, the same on every server whatever its locale. */
const SOONEST_FIRST = 'ORDER BY starts_at, code COLLATE "C"';

/** Rebuilds the entity through Event.create, so even stored data is re-validated. */
function toEvent(row: EventRow): Event {
  return Event.create({
    id: row.id,
    code: row.code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    startsAt: row.starts_at,
    priceCents: row.price_cents,
    seatsAvailable: row.seats_available,
  });
}

/** A "contains" pattern for ILIKE in which %, _ and \ in the user's text match literally. */
function containsPattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
}

/** Builds a parameterised WHERE clause, numbering placeholders as conditions are added. */
class WhereBuilder {
  private readonly conditions: string[] = [];
  readonly values: unknown[] = [];

  add(condition: (placeholder: string) => string, value: unknown): void {
    this.values.push(value);
    this.conditions.push(condition(`$${this.values.length}`));
  }

  toSql(): string {
    return `WHERE ${this.conditions.join(' AND ')}`;
  }
}

/** EventRepository backed by PostgreSQL. Every query is parameterised. */
export class PgEventRepository implements EventRepository {
  constructor(private readonly db: Queryable) {}

  async create(event: Event): Promise<void> {
    await this.guardCodeConflict(event, () =>
      this.db.query(`INSERT INTO events (${COLUMNS}) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`, [
        event.id,
        event.code.value,
        event.name,
        event.venue,
        event.category,
        event.startsAt,
        event.priceCents,
        event.seatsAvailable,
      ]),
    );
  }

  async findById(id: string): Promise<Event | undefined> {
    if (!isUuid(id)) return undefined;
    return this.findOne(`SELECT ${COLUMNS} FROM events WHERE id = $1`, [id]);
  }

  async findByIds(ids: readonly string[]): Promise<Event[]> {
    const validIds = ids.filter(isUuid);
    if (validIds.length === 0) return [];
    // One query for the whole list, passed as a single array parameter.
    const result = await this.db.query<EventRow>(
      `SELECT ${COLUMNS} FROM events WHERE id = ANY($1::uuid[])`,
      [validIds],
    );
    return result.rows.map(toEvent);
  }

  async updateDetails(event: Event): Promise<Event | undefined> {
    if (!isUuid(event.id)) return undefined;
    return this.guardCodeConflict(event, () =>
      this.findOne(
        `UPDATE events
            SET code = $2, name = $3, venue = $4, category = $5, starts_at = $6, price_cents = $7
          WHERE id = $1
      RETURNING ${COLUMNS}`,
        [
          event.id,
          event.code.value,
          event.name,
          event.venue,
          event.category,
          event.startsAt,
          event.priceCents,
        ],
      ),
    );
  }

  async addSeats(id: string, seats: number): Promise<Event | undefined> {
    if (!isUuid(id)) return undefined;
    // A single UPDATE: the database adds to whatever the count is at that instant.
    return this.findOne(
      `UPDATE events SET seats_available = seats_available + $2 WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, seats],
    );
  }

  async reserveSeats(id: string, tickets: number, now: Date): Promise<Event | undefined> {
    if (!isUuid(id)) return undefined;
    // Check and decrement in one statement: the row lock makes concurrent bookings queue up,
    // and each re-checks the condition against the latest count, so seats never go negative.
    return this.findOne(
      `UPDATE events SET seats_available = seats_available - $2
        WHERE id = $1 AND seats_available >= $2 AND starts_at > $3
    RETURNING ${COLUMNS}`,
      [id, tickets, now],
    );
  }

  async remove(id: string): Promise<boolean> {
    if (!isUuid(id)) return false;
    try {
      const result = await this.db.query('DELETE FROM events WHERE id = $1', [id]);
      return result.rowCount === 1;
    } catch (error) {
      // ON DELETE RESTRICT on bookings.event_id: the database itself refuses, even if a
      // booking is made at the very moment of the delete.
      if (isReferencedRowError(error, 'bookings_event_id_fkey')) {
        throw eventHasBookings();
      }
      throw error;
    }
  }

  async findByCode(code: EventCode): Promise<Event | undefined> {
    return this.findOne(`SELECT ${COLUMNS} FROM events WHERE code = $1`, [code.value]);
  }

  async findUpcoming(now: Date): Promise<Event[]> {
    return this.search({}, now);
  }

  async search(criteria: EventSearchCriteria, now: Date): Promise<Event[]> {
    const where = new WhereBuilder();
    where.add((p) => `starts_at > ${p}`, now);
    if (criteria.name !== undefined) {
      where.add((p) => `name ILIKE ${p} ESCAPE '\\'`, containsPattern(criteria.name));
    }
    if (criteria.venue !== undefined) {
      where.add((p) => `venue ILIKE ${p} ESCAPE '\\'`, containsPattern(criteria.venue));
    }
    if (criteria.category !== undefined) where.add((p) => `category = ${p}`, criteria.category);
    if (criteria.startsFrom !== undefined)
      where.add((p) => `starts_at >= ${p}`, criteria.startsFrom);
    if (criteria.startsTo !== undefined) where.add((p) => `starts_at <= ${p}`, criteria.startsTo);
    if (criteria.minPriceCents !== undefined) {
      where.add((p) => `price_cents >= ${p}`, criteria.minPriceCents);
    }
    if (criteria.maxPriceCents !== undefined) {
      where.add((p) => `price_cents <= ${p}`, criteria.maxPriceCents);
    }

    const result = await this.db.query<EventRow>(
      `SELECT ${COLUMNS} FROM events ${where.toSql()} ${SOONEST_FIRST}`,
      where.values,
    );
    return result.rows.map(toEvent);
  }

  private async findOne(sql: string, values: unknown[]): Promise<Event | undefined> {
    const result = await this.db.query<EventRow>(sql, values);
    const row = result.rows[0];
    return row && toEvent(row);
  }

  /**
   * The unique constraint is the final word on duplicate codes: it also catches two admins
   * saving the same code at the same moment, which the service's earlier check cannot.
   */
  private async guardCodeConflict<T>(event: Event, write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (isPostgresError(error, PG_UNIQUE_VIOLATION, 'events_code_key')) {
        throw eventCodeTaken(event.code.value);
      }
      throw error;
    }
  }
}
