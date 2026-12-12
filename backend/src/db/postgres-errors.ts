/** SQLSTATE codes this app reacts to. See the PostgreSQL "Error Codes" appendix. */
export const PG_UNIQUE_VIOLATION = '23505';
export const PG_FOREIGN_KEY_VIOLATION = '23503';
/** Newer PostgreSQL versions report ON DELETE RESTRICT with this more specific code. */
export const PG_RESTRICT_VIOLATION = '23001';

/** True when a pg error is the given SQLSTATE, optionally on a specific constraint. */
export function isPostgresError(error: unknown, code: string, constraint?: string): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const pgError = error as { code?: unknown; constraint?: unknown };
  return pgError.code === code && (constraint === undefined || pgError.constraint === constraint);
}

/** A delete refused because rows still reference it, whichever code the server version uses. */
export function isReferencedRowError(error: unknown, constraint: string): boolean {
  return (
    isPostgresError(error, PG_FOREIGN_KEY_VIOLATION, constraint) ||
    isPostgresError(error, PG_RESTRICT_VIOLATION, constraint)
  );
}
