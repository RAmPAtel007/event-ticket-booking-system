import type { HttpClient } from './http-client';
import type { Booking, MyBooking } from './types';

export interface BookingsApi {
  listMine(signal?: AbortSignal): Promise<MyBooking[]>;
  cancel(bookingId: string): Promise<Booking>;
}

export function createBookingsApi(http: HttpClient): BookingsApi {
  return {
    async listMine(signal) {
      const { bookings } = await http.request<{ bookings: MyBooking[] }>({
        method: 'GET',
        path: '/bookings/me',
        signal,
      });
      return bookings;
    },
    async cancel(bookingId) {
      const { booking } = await http.request<{ booking: Booking }>({
        method: 'POST',
        path: `/bookings/${encodeURIComponent(bookingId)}/cancel`,
      });
      return booking;
    },
  };
}
