import { describe, expect, it } from 'vitest';
import { DEMO_ADMIN, DEMO_USER, demoEvents } from '../../../src/cli/demo-data';
import { MIN_PASSWORD_LENGTH } from '../../../src/domain/value-objects/password-policy';
import { Event } from '../../../src/domain/entities/event';
import { isEventCategory } from '../../../src/domain/value-objects/event-category';

const NOW = new Date('2027-03-01T09:00:00.000Z');

describe('demo accounts', () => {
  it('describes one admin and one ordinary visitor', () => {
    expect(DEMO_ADMIN.email).not.toEqual(DEMO_USER.email);
  });

  it('uses passwords the domain accepts, so the seed cannot fail on them', () => {
    for (const account of [DEMO_ADMIN, DEMO_USER]) {
      expect(account.password.length).toBeGreaterThanOrEqual(MIN_PASSWORD_LENGTH);
      expect(account.name.trim()).not.toEqual('');
    }
  });

  it('uses the reserved .example domain, so the addresses can never reach anyone', () => {
    for (const account of [DEMO_ADMIN, DEMO_USER]) {
      expect(account.email).toMatch(/\.example$/);
    }
  });
});

describe('demoEvents', () => {
  it('builds a catalogue the domain accepts', () => {
    for (const input of demoEvents(NOW)) {
      expect(() => Event.create({ ...input, id: crypto.randomUUID() })).not.toThrow();
    }
  });

  it('gives every event a unique code', () => {
    const codes = demoEvents(NOW).map((event) => event.code);

    expect(new Set(codes).size).toEqual(codes.length);
  });

  it('only uses categories the domain knows', () => {
    for (const { category } of demoEvents(NOW)) {
      expect(isEventCategory(category)).toBe(true);
    }
  });

  it('places every event in the future, so all of them are bookable', () => {
    for (const { startsAt } of demoEvents(NOW)) {
      expect(startsAt.getTime()).toBeGreaterThan(NOW.getTime());
    }
  });

  it('moves with the clock, so a seed run is never stale', () => {
    const shift = 60 * 24 * 60 * 60 * 1000;
    const later = new Date(NOW.getTime() + shift);

    const startTimes = demoEvents(NOW).map((event) => event.startsAt.getTime());
    const laterStartTimes = demoEvents(later).map((event) => event.startsAt.getTime());

    expect(laterStartTimes).toEqual(startTimes.map((time) => time + shift));
  });

  it('includes a sold-out event, so the disabled Book button can be seen', () => {
    expect(demoEvents(NOW).some((event) => event.seatsAvailable === 0)).toBe(true);
  });

  it('includes an event with few seats left, so the warning can be seen', () => {
    expect(
      demoEvents(NOW).some((event) => event.seatsAvailable > 0 && event.seatsAvailable <= 10),
    ).toBe(true);
  });

  it('spans several categories and venues, so searching has something to find', () => {
    const events = demoEvents(NOW);

    expect(new Set(events.map((event) => event.category)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(events.map((event) => event.venue)).size).toBeGreaterThanOrEqual(4);
  });
});
