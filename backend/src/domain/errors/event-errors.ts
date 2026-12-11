import { ConflictError } from './error-categories';

/** Raised wherever a duplicate event code is caught: by the service or by the database. */
export function eventCodeTaken(code: string): ConflictError {
  return new ConflictError('EVENT_CODE_TAKEN', `Another event already uses the code ${code}.`, {
    details: { code },
  });
}
