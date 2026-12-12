import { BusinessRuleError, ConflictError, NotFoundError } from './error-categories';

/** Raised wherever a duplicate event code is caught: by the service or by the database. */
export function eventCodeTaken(code: string): ConflictError {
  return new ConflictError('EVENT_CODE_TAKEN', `Another event already uses the code ${code}.`, {
    details: { code },
  });
}

export function eventNotFound(id: string): NotFoundError {
  return new NotFoundError('EVENT_NOT_FOUND', 'This event does not exist.', { details: { id } });
}

/** Bookings are a record of money paid, so their event must stay. */
export function eventHasBookings(): ConflictError {
  return new ConflictError(
    'EVENT_HAS_BOOKINGS',
    'This event has bookings, so it cannot be deleted. Its bookings are a record of payments.',
  );
}

/** Bookings and cancellations close when an event starts. */
export function eventAlreadyStarted(): BusinessRuleError {
  return new BusinessRuleError(
    'EVENT_ALREADY_STARTED',
    'This event has already started, so its bookings can no longer change.',
  );
}
