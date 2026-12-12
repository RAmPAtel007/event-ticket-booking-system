import type { MyBooking } from '../api/types';
import { useApi } from '../api/useApi';
import { type Query, useQuery } from './useQuery';

/** The signed-in user's bookings, newest first. */
export function useMyBookings(): Query<MyBooking[]> {
  const { bookingsApi } = useApi();
  return useQuery('my-bookings', (signal) => bookingsApi.listMine(signal));
}
