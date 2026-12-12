import { describe, expect, it } from 'vitest';
import { formatEventDate, formatPrice, seatsLabel } from './format';

describe('formatPrice', () => {
  it.each([
    [0, 'Free'],
    [150_000, '₹1,500'],
    [150_050, '₹1,500.50'],
    [99, '₹0.99'],
    [1_234_567_800, '₹1,23,45,678'],
  ])('shows %i cents as %s', (cents, expected) => {
    expect(formatPrice(cents)).toBe(expected);
  });
});

describe('formatEventDate', () => {
  it('shows the weekday, date, year and time in the given time zone', () => {
    const text = formatEventDate('2027-02-01T14:30:00.000Z', 'Asia/Kolkata');

    expect(text).toMatch(/Mon/);
    expect(text).toMatch(/1 Feb/);
    expect(text).toMatch(/2027/);
    expect(text).toMatch(/8:00\s?pm/i);
  });
});

describe('seatsLabel', () => {
  it.each([
    [0, 'Sold out'],
    [1, '1 seat left'],
    [42, '42 seats left'],
  ])('describes %i seats as %s', (seats, expected) => {
    expect(seatsLabel(seats)).toBe(expected);
  });
});
