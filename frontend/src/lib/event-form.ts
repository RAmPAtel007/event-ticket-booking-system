import type { EventDetailsInput, NewEventInput } from '../api/admin-api';
import type { EventCategory, EventSummary } from '../api/types';
import { parseRupees } from './event-filters';

/** The admin event form exactly as typed. Mirrors the backend's rules for instant feedback. */
export interface EventForm {
  code: string;
  name: string;
  venue: string;
  category: EventCategory | '';
  /** A datetime-local value (yyyy-mm-ddThh:mm) in the admin's time zone. */
  startsAt: string;
  /** Rupees, as typed. */
  price: string;
  /** Only used when creating: afterwards seats change through "Add seats" and bookings. */
  seats: string;
}

export type EventFormErrors = Partial<Record<keyof EventForm, string>>;

export const EMPTY_EVENT_FORM: EventForm = {
  code: '',
  name: '',
  venue: '',
  category: '',
  startsAt: '',
  price: '',
  seats: '',
};

const CODE_PATTERN = /^[A-Z0-9-]{3,30}$/;
const MAX_TEXT = 150;
const MAX_PRICE_CENTS = 100_000_000;
const MAX_SEATS = 1_000_000;

function checkText(value: string, emptyMessage: string): string | undefined {
  const trimmed = value.trim();
  if (trimmed === '') return emptyMessage;
  if (trimmed.length > MAX_TEXT) return `Use at most ${MAX_TEXT} characters.`;
  return undefined;
}

function checkStart(value: string, now: number): string | undefined {
  if (value === '') return 'Choose when the event starts.';
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return 'Choose a valid date and time.';
  if (time <= now) return 'The event must start in the future.';
  return undefined;
}

function checkPrice(value: string): string | undefined {
  const parsed = parseRupees(value);
  if (parsed.kind === 'empty') return 'Enter a price in rupees (0 for a free event).';
  if (parsed.kind === 'invalid') return 'Enter an amount in rupees, like 500 or 499.50.';
  if (parsed.cents > MAX_PRICE_CENTS) return 'Use at most ₹10,00,000.';
  return undefined;
}

function checkSeats(value: string): string | undefined {
  const trimmed = value.trim();
  return /^\d+$/.test(trimmed) && Number(trimmed) <= MAX_SEATS
    ? undefined
    : 'Enter a whole number of seats, 0 or more.';
}

export function validateEventForm(
  form: EventForm,
  { isNew, now }: { isNew: boolean; now: number },
): EventFormErrors {
  const checks: EventFormErrors = {
    code: CODE_PATTERN.test(form.code.trim().toUpperCase())
      ? undefined
      : 'Use 3 to 30 letters, digits or hyphens, like ROCK-2027.',
    name: checkText(form.name, 'Enter the event name.'),
    venue: checkText(form.venue, 'Enter the venue.'),
    category: form.category ? undefined : 'Choose a category.',
    startsAt: checkStart(form.startsAt, now),
    price: checkPrice(form.price),
    seats: isNew ? checkSeats(form.seats) : undefined,
  };
  return Object.fromEntries(
    Object.entries(checks).filter(([, message]) => message !== undefined),
  ) as EventFormErrors;
}

/** API details from a form that passed validateEventForm. */
export function toEventDetails(form: EventForm): EventDetailsInput {
  const price = parseRupees(form.price);
  return {
    code: form.code.trim().toUpperCase(),
    name: form.name.trim(),
    venue: form.venue.trim(),
    category: form.category as EventCategory,
    // A datetime-local value has no zone, so Date reads it as the admin's local time.
    startsAt: new Date(form.startsAt).toISOString(),
    priceCents: price.kind === 'ok' ? price.cents : 0,
  };
}

export function toNewEvent(form: EventForm): NewEventInput {
  return { ...toEventDetails(form), seatsAvailable: Number(form.seats.trim()) };
}

const pad = (value: number) => String(value).padStart(2, '0');

/** An ISO instant as a datetime-local value in the viewer's time zone. */
function toLocalInput(iso: string): string {
  const date = new Date(iso);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

function toRupeesText(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

export function eventFormFromEvent(event: EventSummary): EventForm {
  return {
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: toLocalInput(event.startsAt),
    price: toRupeesText(event.priceCents),
    seats: String(event.seatsAvailable),
  };
}
