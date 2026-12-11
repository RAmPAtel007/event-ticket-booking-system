import { ValidationError } from '../errors';

const EVENT_CODE_PATTERN = /^[A-Z0-9-]{3,30}$/;

/**
 * Human-facing identifier of an event, e.g. "ROCK-2027".
 * Stored upper-case so uniqueness does not depend on how an admin typed it.
 */
export class EventCode {
  private constructor(readonly value: string) {}

  static create(raw: string): EventCode {
    const normalised = raw.trim().toUpperCase();
    if (!EVENT_CODE_PATTERN.test(normalised)) {
      throw new ValidationError(
        'INVALID_EVENT_CODE',
        'Event code must be 3 to 30 characters long and use only letters, digits or hyphens.',
        { details: { code: raw } },
      );
    }
    return new EventCode(normalised);
  }

  equals(other: EventCode): boolean {
    return this.value === other.value;
  }
}
