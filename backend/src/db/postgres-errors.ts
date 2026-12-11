/** SQLSTATE codes this app reacts to. See the PostgreSQL "Error Codes" appendix. */
export const PG_UNIQUE_VIOLATION = '23505';

/** True when a pg error is the given SQLSTATE, optionally on a specific constraint. */
export function isPostgresError(error: unknown, code: string, constraint?: string): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const pgError = error as { code?: unknown; constraint?: unknown };
  return pgError.code === code && (constraint === undefined || pgError.constraint === constraint);
}
