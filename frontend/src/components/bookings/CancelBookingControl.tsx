import { errorMessage } from '../../api/error-message';
import type { Booking, MyBooking } from '../../api/types';
import { useApi } from '../../api/useApi';
import { ConfirmAction } from '../ui/ConfirmAction';

interface CancelBookingControlProps {
  booking: MyBooking;
  onCancelled(booking: Booking): void;
  /** The server refused; its message explains why. The page refreshes the list. */
  onRefused(message: string): void;
}

/** Cancelling releases the seats and cannot be undone, so it asks first. */
export function CancelBookingControl({
  booking,
  onCancelled,
  onRefused,
}: CancelBookingControlProps) {
  const { bookingsApi } = useApi();
  const tickets = `${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'}`;

  return (
    <ConfirmAction
      triggerLabel="Cancel booking"
      question={`Cancel ${tickets} for ${booking.event.name}? Your seats go back on sale. This cannot be undone.`}
      keepLabel="Keep booking"
      confirmLabel="Yes, cancel booking"
      busyLabel="Cancelling…"
      onConfirm={async () => {
        try {
          onCancelled(await bookingsApi.cancel(booking.id));
        } catch (error) {
          onRefused(errorMessage(error));
        }
      }}
    />
  );
}
