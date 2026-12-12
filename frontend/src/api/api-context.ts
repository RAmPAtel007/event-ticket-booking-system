import { createContext } from 'react';
import type { AdminApi } from './admin-api';
import type { BookingsApi } from './bookings-api';
import type { EventsApi } from './events-api';

/** Every API a screen may call. Provided once at the root; replaced by fakes in tests. */
export interface Apis {
  eventsApi: EventsApi;
  bookingsApi: BookingsApi;
  adminApi: AdminApi;
}

export const ApiContext = createContext<Apis | null>(null);
