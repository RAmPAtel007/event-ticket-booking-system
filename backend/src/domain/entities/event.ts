import { ValidationError } from '../errors';
import {
  EVENT_CATEGORIES,
  type EventCategory,
  isEventCategory,
} from '../value-objects/event-category';
import { EventCode } from '../value-objects/event-code';

const MAX_TEXT_LENGTH = 150;

/** Raw input, as it arrives from a request or a database row. */
export interface CreateEventProps {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  priceCents: number;
  seatsAvailable: number;
}

/** The details an admin may edit after creation. */
export type EventDetails = Omit<CreateEventProps, 'id' | 'seatsAvailable'>;

interface EventState {
  id: string;
  code: EventCode;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  priceCents: number;
  seatsAvailable: number;
}

function requireText(value: string, errorCode: string, label: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_TEXT_LENGTH) {
    throw new ValidationError(
      errorCode,
      `${label} must be between 1 and ${MAX_TEXT_LENGTH} characters.`,
    );
  }
  return trimmed;
}

function requireCategory(value: string): EventCategory {
  if (!isEventCategory(value)) {
    throw new ValidationError(
      'INVALID_CATEGORY',
      `Category must be one of: ${EVENT_CATEGORIES.join(', ')}.`,
      { details: { category: value } },
    );
  }
  return value;
}

function requireValidDate(value: Date): Date {
  if (Number.isNaN(value.getTime())) {
    throw new ValidationError('INVALID_START_TIME', 'Start time must be a valid date and time.');
  }
  return new Date(value);
}

function requireWholeNonNegative(value: number, errorCode: string, message: string): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new ValidationError(errorCode, message, { details: { value } });
  }
  return value;
}

/**
 * An event people can book tickets for. Instances are always valid:
 * every way of creating one checks the invariants below.
 */
export class Event {
  private constructor(private readonly state: EventState) {}

  static create(props: CreateEventProps): Event {
    return new Event({
      id: props.id,
      code: EventCode.create(props.code),
      name: requireText(props.name, 'INVALID_EVENT_NAME', 'Event name'),
      venue: requireText(props.venue, 'INVALID_VENUE', 'Venue'),
      category: requireCategory(props.category),
      startsAt: requireValidDate(props.startsAt),
      priceCents: requireWholeNonNegative(
        props.priceCents,
        'INVALID_PRICE',
        'Price must be a whole, non-negative amount in cents.',
      ),
      seatsAvailable: requireWholeNonNegative(
        props.seatsAvailable,
        'INVALID_SEAT_COUNT',
        'Seats available must be a whole, non-negative number.',
      ),
    });
  }

  /**
   * A validated copy with new editable details. The id and seat count are kept:
   * seats change only through bookings and add-seats, never through an edit.
   */
  withDetails(details: EventDetails): Event {
    return Event.create({ ...details, id: this.id, seatsAvailable: this.seatsAvailable });
  }

  get id(): string {
    return this.state.id;
  }

  get code(): EventCode {
    return this.state.code;
  }

  get name(): string {
    return this.state.name;
  }

  get venue(): string {
    return this.state.venue;
  }

  get category(): EventCategory {
    return this.state.category;
  }

  /** A copy, so callers cannot change the event's start time by mutating the Date. */
  get startsAt(): Date {
    return new Date(this.state.startsAt);
  }

  get priceCents(): number {
    return this.state.priceCents;
  }

  get seatsAvailable(): number {
    return this.state.seatsAvailable;
  }

  hasStarted(now: Date): boolean {
    return this.state.startsAt.getTime() <= now.getTime();
  }

  isSoldOut(): boolean {
    return this.state.seatsAvailable === 0;
  }
}
