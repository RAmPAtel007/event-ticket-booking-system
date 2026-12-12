import { EVENT_CATEGORIES, type EventCategory, type EventFilters } from '../api/types';

/** The search form exactly as typed. Also what the URL holds, so searches can be bookmarked. */
export interface FilterForm {
  name: string;
  venue: string;
  category: EventCategory | '';
  /** yyyy-mm-dd, from a date input. */
  from: string;
  to: string;
  /** Rupees, as typed. */
  min: string;
  max: string;
}

export type FilterErrors = Partial<Record<keyof FilterForm, string>>;

export const EMPTY_FILTER_FORM: FilterForm = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  min: '',
  max: '',
};

const FORM_KEYS = Object.keys(EMPTY_FILTER_FORM) as (keyof FilterForm)[];
const RUPEES_PATTERN = /^(\d+)(?:\.(\d{1,2}))?$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const AMOUNT_MESSAGE = 'Enter an amount in rupees, like 500 or 499.50.';

export type ParsedRupees = { kind: 'empty' } | { kind: 'ok'; cents: number } | { kind: 'invalid' };

/** Rupees as typed into whole cents, without floating-point rounding. */
export function parseRupees(text: string): ParsedRupees {
  const trimmed = text.trim();
  if (trimmed === '') return { kind: 'empty' };
  const match = RUPEES_PATTERN.exec(trimmed);
  if (!match) return { kind: 'invalid' };
  const [, whole = '0', fraction = ''] = match;
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? { kind: 'ok', cents } : { kind: 'invalid' };
}

/** The start (00:00) or end (23:59:59.999) of a yyyy-mm-dd day in the viewer's time zone. */
function dayBoundary(day: string, edge: 'start' | 'end'): string | undefined {
  const match = DATE_PATTERN.exec(day);
  if (!match) return undefined;
  const [, year, month, date] = match.map(Number);
  if (year === undefined || month === undefined || date === undefined) return undefined;
  const time = edge === 'start' ? [0, 0, 0, 0] : [23, 59, 59, 999];
  return new Date(
    year,
    month - 1,
    date,
    ...(time as [number, number, number, number]),
  ).toISOString();
}

export function validateFilterForm(form: FilterForm): FilterErrors {
  const errors: FilterErrors = {};
  const min = parseRupees(form.min);
  const max = parseRupees(form.max);
  if (min.kind === 'invalid') errors.min = AMOUNT_MESSAGE;
  if (max.kind === 'invalid') errors.max = AMOUNT_MESSAGE;
  if (min.kind === 'ok' && max.kind === 'ok' && min.cents > max.cents) {
    errors.max = 'The maximum price must not be lower than the minimum.';
  }
  // yyyy-mm-dd strings compare correctly as text.
  if (form.from && form.to && form.from > form.to) {
    errors.to = 'The end date must not be before the start date.';
  }
  return errors;
}

/** API filters for a valid form, or undefined when nothing is filtered ("list everything"). */
export function toEventFilters(form: FilterForm): EventFilters | undefined {
  const filters: EventFilters = {};
  const name = form.name.trim();
  const venue = form.venue.trim();
  const min = parseRupees(form.min);
  const max = parseRupees(form.max);

  if (name) filters.name = name;
  if (venue) filters.venue = venue;
  if (form.category) filters.category = form.category;
  const startsFrom = dayBoundary(form.from, 'start');
  const startsTo = dayBoundary(form.to, 'end');
  if (startsFrom) filters.startsFrom = startsFrom;
  if (startsTo) filters.startsTo = startsTo;
  if (min.kind === 'ok') filters.minPriceCents = min.cents;
  if (max.kind === 'ok') filters.maxPriceCents = max.cents;

  return Object.keys(filters).length > 0 ? filters : undefined;
}

export function paramsFromFilterForm(form: FilterForm): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of FORM_KEYS) {
    const value = form[key].trim();
    if (value) params.set(key, value);
  }
  return params;
}

function isCategory(value: string): value is EventCategory {
  return (EVENT_CATEGORIES as readonly string[]).includes(value);
}

export function filterFormFromParams(params: URLSearchParams): FilterForm {
  const category = params.get('category') ?? '';
  return {
    name: params.get('name') ?? '',
    venue: params.get('venue') ?? '',
    category: isCategory(category) ? category : '',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    min: params.get('min') ?? '',
    max: params.get('max') ?? '',
  };
}
