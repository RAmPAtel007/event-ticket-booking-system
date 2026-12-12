import { describe, expect, it } from 'vitest';
import {
  EMPTY_FILTER_FORM,
  filterFormFromParams,
  paramsFromFilterForm,
  parseRupees,
  toEventFilters,
  validateFilterForm,
} from './event-filters';

describe('parseRupees', () => {
  it.each([
    ['', { kind: 'empty' }],
    ['  ', { kind: 'empty' }],
    ['0', { kind: 'ok', cents: 0 }],
    ['1500', { kind: 'ok', cents: 150_000 }],
    ['1500.5', { kind: 'ok', cents: 150_050 }],
    [' 99.99 ', { kind: 'ok', cents: 9_999 }],
  ])('reads %j as %j', (text, expected) => {
    expect(parseRupees(text)).toEqual(expected);
  });

  it.each(['-5', '1,500', '12.345', 'abc', '1e3', '.5'])('refuses %j', (text) => {
    expect(parseRupees(text)).toEqual({ kind: 'invalid' });
  });
});

describe('validateFilterForm', () => {
  it('accepts an empty form', () => {
    expect(validateFilterForm(EMPTY_FILTER_FORM)).toEqual({});
  });

  it('flags amounts that are not prices', () => {
    expect(validateFilterForm({ ...EMPTY_FILTER_FORM, min: 'cheap', max: '-1' })).toEqual({
      min: 'Enter an amount in rupees, like 500 or 499.50.',
      max: 'Enter an amount in rupees, like 500 or 499.50.',
    });
  });

  it('flags a minimum price above the maximum', () => {
    expect(validateFilterForm({ ...EMPTY_FILTER_FORM, min: '900', max: '500' })).toEqual({
      max: 'The maximum price must not be lower than the minimum.',
    });
  });

  it('flags an end date before the start date', () => {
    expect(
      validateFilterForm({ ...EMPTY_FILTER_FORM, from: '2027-03-10', to: '2027-03-01' }),
    ).toEqual({ to: 'The end date must not be before the start date.' });
  });

  it('accepts the same day as both start and end', () => {
    expect(
      validateFilterForm({ ...EMPTY_FILTER_FORM, from: '2027-03-10', to: '2027-03-10' }),
    ).toEqual({});
  });
});

describe('toEventFilters', () => {
  it('is undefined when no filter is set, meaning "list every upcoming event"', () => {
    expect(toEventFilters({ ...EMPTY_FILTER_FORM, name: '   ' })).toBeUndefined();
  });

  it('converts the form into API filters: trimmed text, cents, and whole days', () => {
    const filters = toEventFilters({
      name: ' rock ',
      venue: 'Mumbai',
      category: 'concert',
      from: '2027-03-01',
      to: '2027-03-10',
      min: '500',
      max: '1500.50',
    });

    expect(filters).toEqual({
      name: 'rock',
      venue: 'Mumbai',
      category: 'concert',
      startsFrom: new Date(2027, 2, 1, 0, 0, 0, 0).toISOString(),
      startsTo: new Date(2027, 2, 10, 23, 59, 59, 999).toISOString(),
      minPriceCents: 50_000,
      maxPriceCents: 150_050,
    });
  });

  it('allows a free-only search (maximum price 0)', () => {
    expect(toEventFilters({ ...EMPTY_FILTER_FORM, max: '0' })).toEqual({ maxPriceCents: 0 });
  });
});

describe('the URL', () => {
  it('keeps only the filters that are set, in readable form', () => {
    const params = paramsFromFilterForm({ ...EMPTY_FILTER_FORM, name: ' rock ', min: '500' });

    expect(params.toString()).toBe('name=rock&min=500');
  });

  it('restores the form from the URL, ignoring unknown categories', () => {
    const form = filterFormFromParams(new URLSearchParams('name=rock&category=karaoke&max=900'));

    expect(form).toEqual({ ...EMPTY_FILTER_FORM, name: 'rock', max: '900' });
  });
});
