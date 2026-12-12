import { describe, expect, it } from 'vitest';
import { eventFixture } from '../test/event-fixtures';
import {
  EMPTY_EVENT_FORM,
  type EventForm,
  eventFormFromEvent,
  toEventDetails,
  toNewEvent,
  validateEventForm,
} from './event-form';

const NOW = new Date(2027, 0, 1, 10, 0).getTime();

const VALID: EventForm = {
  code: 'rock-2027',
  name: ' Rock Night ',
  venue: 'NSCI Dome, Mumbai',
  category: 'concert',
  startsAt: '2027-02-01T20:00',
  price: '1500.50',
  seats: '200',
};

describe('validateEventForm', () => {
  it('accepts a complete, valid event', () => {
    expect(validateEventForm(VALID, { isNew: true, now: NOW })).toEqual({});
  });

  it('asks for every missing field', () => {
    expect(validateEventForm(EMPTY_EVENT_FORM, { isNew: true, now: NOW })).toEqual({
      code: 'Use 3 to 30 letters, digits or hyphens, like ROCK-2027.',
      name: 'Enter the event name.',
      venue: 'Enter the venue.',
      category: 'Choose a category.',
      startsAt: 'Choose when the event starts.',
      price: 'Enter a price in rupees (0 for a free event).',
      seats: 'Enter a whole number of seats, 0 or more.',
    });
  });

  it.each(['AB', 'ROCK 2027', 'ROCK_2027', 'X'.repeat(31)])('rejects the code %j', (code) => {
    expect(validateEventForm({ ...VALID, code }, { isNew: true, now: NOW }).code).toBeDefined();
  });

  it('rejects names and venues over 150 characters', () => {
    const long = 'x'.repeat(151);

    expect(
      validateEventForm({ ...VALID, name: long, venue: long }, { isNew: true, now: NOW }),
    ).toEqual({
      name: 'Use at most 150 characters.',
      venue: 'Use at most 150 characters.',
    });
  });

  it('requires the event to start in the future', () => {
    expect(
      validateEventForm({ ...VALID, startsAt: '2027-01-01T10:00' }, { isNew: true, now: NOW })
        .startsAt,
    ).toBe('The event must start in the future.');
  });

  it.each([
    ['-1', 'Enter an amount in rupees, like 500 or 499.50.'],
    ['12.345', 'Enter an amount in rupees, like 500 or 499.50.'],
    ['1000000.01', 'Use at most ₹10,00,000.'],
  ])('rejects the price %j', (price, message) => {
    expect(validateEventForm({ ...VALID, price }, { isNew: true, now: NOW }).price).toBe(message);
  });

  it('accepts a free event', () => {
    expect(validateEventForm({ ...VALID, price: '0' }, { isNew: true, now: NOW })).toEqual({});
  });

  it.each(['-1', '2.5', 'many', '1000001'])('rejects %j seats for a new event', (seats) => {
    expect(validateEventForm({ ...VALID, seats }, { isNew: true, now: NOW }).seats).toBe(
      'Enter a whole number of seats, 0 or more.',
    );
  });

  it('ignores the seat field when editing, since seats change only through "Add seats"', () => {
    expect(validateEventForm({ ...VALID, seats: '' }, { isNew: false, now: NOW })).toEqual({});
  });
});

describe('conversions', () => {
  it('turns the form into API details: trimmed, upper-case code, ISO time, cents', () => {
    expect(toEventDetails(VALID)).toEqual({
      code: 'ROCK-2027',
      name: 'Rock Night',
      venue: 'NSCI Dome, Mumbai',
      category: 'concert',
      startsAt: new Date(2027, 1, 1, 20, 0).toISOString(),
      priceCents: 150_050,
    });
  });

  it('adds the seat count for a new event', () => {
    expect(toNewEvent(VALID).seatsAvailable).toBe(200);
  });

  it('fills the form from an existing event, in local time and rupees', () => {
    const startsAt = new Date(2027, 1, 1, 20, 5).toISOString();

    expect(eventFormFromEvent(eventFixture({ startsAt, priceCents: 150_050 }))).toEqual({
      code: 'ROCK-2027',
      name: 'Rock Night',
      venue: 'NSCI Dome, Mumbai',
      category: 'concert',
      startsAt: '2027-02-01T20:05',
      price: '1500.50',
      seats: '200',
    });
  });

  it('shows whole-rupee prices without decimals', () => {
    expect(eventFormFromEvent(eventFixture({ priceCents: 150_000 })).price).toBe('1500');
  });
});
