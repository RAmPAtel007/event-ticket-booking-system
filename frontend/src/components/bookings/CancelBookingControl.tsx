import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '../../api/error-message';
import type { Booking, MyBooking } from '../../api/types';
import { useApi } from '../../api/useApi';
import { Button } from '../ui/Button';

interface CancelBookingControlProps {
  booking: MyBooking;
  onCancelled(booking: Booking): void;
  /** The server refused; its message explains why. The page refreshes the list. */
  onRefused(message: string): void;
}

/**
 * Cancelling releases the seats and cannot be undone, so it takes two steps: the first
 * click only asks, with focus on "Keep booking" so a stray Enter keeps the booking.
 */
export function CancelBookingControl({
  booking,
  onCancelled,
  onRefused,
}: CancelBookingControlProps) {
  const { bookingsApi } = useApi();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const keepButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isConfirming) keepButton.current?.focus();
  }, [isConfirming]);

  async function confirmCancel() {
    setIsSubmitting(true);
    try {
      onCancelled(await bookingsApi.cancel(booking.id));
    } catch (error) {
      setIsConfirming(false);
      onRefused(errorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!isConfirming) {
    return (
      <Button variant="danger" onClick={() => setIsConfirming(true)}>
        Cancel booking
      </Button>
    );
  }

  const tickets = `${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'}`;
  return (
    <div className="flex w-full flex-col gap-3 rounded-2xl bg-danger-soft p-4 text-ink sm:flex-row sm:items-center">
      <p className="flex-1">
        Cancel {tickets} for {booking.event.name}? Your seats go back on sale. This cannot be
        undone.
      </p>
      <div className="flex gap-2">
        <Button ref={keepButton} variant="secondary" onClick={() => setIsConfirming(false)}>
          Keep booking
        </Button>
        <Button
          variant="danger"
          isLoading={isSubmitting}
          loadingText="Cancelling…"
          onClick={confirmCancel}
        >
          Yes, cancel booking
        </Button>
      </div>
    </div>
  );
}
