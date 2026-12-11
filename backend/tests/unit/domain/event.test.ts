import { describe, expect, it } from 'vitest';
import { Event } from '../../../src/domain/entities/event';
import { ValidationError } from '../../../src/domain/errors';
import { NOW, validEventProps } from '../../support/event-fixtures';

function expectValidationError(action: () => unknown, code: string) {
  expect(action).toThrow(ValidationError);
  expect(action).toThrow(expect.objectContaining({ code }));
}

describe('Event', () => {
  describe('creation', () => {
    it('keeps all the details it was created with', () => {
      const event = Event.create(validEventProps());

      expect(event.id).toBe('event-1');
      expect(event.code.value).toBe('ROCK-2027');
      expect(event.name).toBe('Rock Night');
      expect(event.venue).toBe('NSCI Dome, Mumbai');
      expect(event.category).toBe('concert');
      expect(event.startsAt).toEqual(validEventProps().startsAt);
      expect(event.priceCents).toBe(150_000);
      expect(event.seatsAvailable).toBe(200);
    });

    it('normalises the event code and trims the name and venue', () => {
      const event = Event.create(
        validEventProps({ code: ' rock-2027 ', name: '  Rock Night ', venue: ' Arena  ' }),
      );

      expect(event.code.value).toBe('ROCK-2027');
      expect(event.name).toBe('Rock Night');
      expect(event.venue).toBe('Arena');
    });

    it('allows free events and events with no seats left', () => {
      const event = Event.create(validEventProps({ priceCents: 0, seatsAvailable: 0 }));

      expect(event.priceCents).toBe(0);
      expect(event.seatsAvailable).toBe(0);
    });
  });

  describe('invariants', () => {
    it('rejects an invalid event code', () => {
      expectValidationError(
        () => Event.create(validEventProps({ code: 'x' })),
        'INVALID_EVENT_CODE',
      );
    });

    it.each(['', '   ', 'N'.repeat(151)])('rejects the name %j', (name) => {
      expectValidationError(() => Event.create(validEventProps({ name })), 'INVALID_EVENT_NAME');
    });

    it.each(['', '   ', 'V'.repeat(151)])('rejects the venue %j', (venue) => {
      expectValidationError(() => Event.create(validEventProps({ venue })), 'INVALID_VENUE');
    });

    it('rejects an unknown category', () => {
      expectValidationError(
        () => Event.create(validEventProps({ category: 'opera' })),
        'INVALID_CATEGORY',
      );
    });

    it('rejects an invalid start date', () => {
      expectValidationError(
        () => Event.create(validEventProps({ startsAt: new Date('not a date') })),
        'INVALID_START_TIME',
      );
    });

    it.each([-1, 10.5, Number.NaN, Number.POSITIVE_INFINITY])(
      'rejects the price %s (must be a whole, non-negative amount in cents)',
      (priceCents) => {
        expectValidationError(() => Event.create(validEventProps({ priceCents })), 'INVALID_PRICE');
      },
    );

    it.each([-1, 2.5, Number.NaN])('rejects %s seats available', (seatsAvailable) => {
      expectValidationError(
        () => Event.create(validEventProps({ seatsAvailable })),
        'INVALID_SEAT_COUNT',
      );
    });
  });

  describe('hasStarted', () => {
    it('is false before the start time', () => {
      const event = Event.create(validEventProps({ startsAt: new Date(NOW.getTime() + 1) }));

      expect(event.hasStarted(NOW)).toBe(false);
    });

    it('is true exactly at the start time and after it', () => {
      const event = Event.create(validEventProps({ startsAt: NOW }));

      expect(event.hasStarted(NOW)).toBe(true);
      expect(event.hasStarted(new Date(NOW.getTime() + 1))).toBe(true);
    });
  });

  describe('isSoldOut', () => {
    it('is true only when no seats are left', () => {
      expect(Event.create(validEventProps({ seatsAvailable: 0 })).isSoldOut()).toBe(true);
      expect(Event.create(validEventProps({ seatsAvailable: 1 })).isSoldOut()).toBe(false);
    });
  });
});
