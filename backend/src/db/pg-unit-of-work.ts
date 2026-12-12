import type { Pool } from 'pg';
import type { TransactionalRepositories, UnitOfWork } from '../domain/ports/unit-of-work';
import { PgBookingRepository } from '../repositories/pg-booking-repository';
import { PgEventRepository } from '../repositories/pg-event-repository';

/**
 * Runs work in one PostgreSQL transaction on one dedicated connection. The repositories it
 * hands out all use that connection, so their writes commit or roll back together.
 */
export class PgUnitOfWork implements UnitOfWork {
  constructor(private readonly pool: Pool) {}

  async run<T>(work: (repositories: TransactionalRepositories) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    let released = false;
    try {
      await client.query('BEGIN');
      const result = await work({
        events: new PgEventRepository(client),
        bookings: new PgBookingRepository(client),
      });
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // The connection is broken: discard it rather than return it to the pool.
        client.release(true);
        released = true;
      }
      throw error;
    } finally {
      if (!released) client.release();
    }
  }
}
