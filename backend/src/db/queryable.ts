import type { QueryResult, QueryResultRow } from 'pg';

/**
 * Anything that can run a parameterised query: a Pool, or a single client inside a
 * transaction. Repositories depend on this, so the same code works in both cases.
 */
export interface Queryable {
  query<R extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[],
  ): Promise<QueryResult<R>>;
}
