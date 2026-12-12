/** Display helpers. Locale and currency live here, so changing them is a one-file edit. */

const LOCALE = 'en-IN';
const CURRENCY = 'INR';

/** Whole cents (paise) as rupees, with Indian digit grouping; decimals only when needed. */
export function formatPrice(cents: number): string {
  if (cents === 0) return 'Free';
  const hasPaise = cents % 100 !== 0;
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: CURRENCY,
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

/** e.g. "Mon, 1 Feb 2027, 8:00 pm", in the viewer's time zone unless one is given. */
export function formatEventDate(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  }).format(new Date(iso));
}

export function seatsLabel(seats: number): string {
  if (seats === 0) return 'Sold out';
  return `${seats} ${seats === 1 ? 'seat' : 'seats'} left`;
}
