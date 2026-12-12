/** Shapes of the backend's JSON responses. Kept in one place so a contract change shows up here. */

export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

/** What register and login return: the signed-in user and their bearer token. */
export interface Session {
  user: User;
  token: string;
}

export const EVENT_CATEGORIES = [
  'concert',
  'conference',
  'sports',
  'theatre',
  'comedy',
  'other',
] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

/** Money is always whole cents (paise), as the API sends it: no floating-point rounding. */
export interface EventSummary {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  /** ISO 8601 instant. */
  startsAt: string;
  priceCents: number;
  seatsAvailable: number;
}

/** Every filter is optional; ranges include both ends. */
export interface EventFilters {
  name?: string;
  venue?: string;
  category?: EventCategory;
  startsFrom?: string;
  startsTo?: string;
  minPriceCents?: number;
  maxPriceCents?: number;
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface Booking {
  id: string;
  eventId: string;
  tickets: number;
  unitPriceCents: number;
  totalPriceCents: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
}

/** The event details shown with each of the user's bookings. */
export interface BookedEvent {
  id: string;
  code: string;
  name: string;
  venue: string;
  startsAt: string;
}

/** One entry of GET /bookings/me. canCancel is decided by the server. */
export interface MyBooking extends Booking {
  canCancel: boolean;
  event: BookedEvent;
}
