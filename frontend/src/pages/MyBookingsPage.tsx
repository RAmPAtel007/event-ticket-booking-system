import { useState } from 'react';
import { Link } from 'react-router';
import type { Booking, MyBooking } from '../api/types';
import { BookingItem } from '../components/bookings/BookingItem';
import { CancelBookingControl } from '../components/bookings/CancelBookingControl';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { useMyBookings } from '../hooks/useMyBookings';
import { useNow } from '../hooks/useNow';

/**
 * The server decides canCancel; the local clock also closes cancellation the moment the
 * event starts, for a page that stays open. The server checks again either way.
 */
function cancellationState(booking: MyBooking, now: number): 'open' | 'started' | 'none' {
  if (booking.status === 'cancelled') return 'none';
  const started = new Date(booking.event.startsAt).getTime() <= now;
  return booking.canCancel && !started ? 'open' : 'started';
}

interface Notice {
  tone: 'success' | 'error';
  text: string;
}

export function MyBookingsPage() {
  const { data: bookings, isLoading, error, reload } = useMyBookings();
  const now = useNow();
  // Kept per booking, so the message stays on it after the list refreshes.
  const [notices, setNotices] = useState<Record<string, Notice>>({});

  function noteOn(bookingId: string, notice: Notice) {
    setNotices((current) => ({ ...current, [bookingId]: notice }));
    reload();
  }

  function handleCancelled(booking: Booking) {
    const seats = `${booking.tickets} ${booking.tickets === 1 ? 'seat has' : 'seats have'}`;
    noteOn(booking.id, {
      tone: 'success',
      text: `Booking cancelled. Your ${seats} been released.`,
    });
  }

  return (
    <section>
      <h1 className="text-4xl">My bookings</h1>
      <p className="mt-2 text-muted">Every booking you have made, newest first.</p>

      <div className="mt-8">
        {error ? (
          <div className="flex flex-col items-start gap-4">
            <Alert>{error}</Alert>
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          </div>
        ) : isLoading && !bookings ? (
          <p role="status" className="text-muted">
            Loading your bookings…
          </p>
        ) : bookings && bookings.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-3xl bg-sand p-10 text-center">
            <p className="text-muted">You have no bookings yet.</p>
            <Link
              to="/events"
              className="inline-flex h-12 items-center rounded-full bg-brand px-8 font-medium text-white hover:bg-brand-hover"
            >
              Browse events
            </Link>
          </div>
        ) : (
          <ul className="flex flex-col gap-4">
            {bookings?.map((booking) => {
              const state = cancellationState(booking, now);
              return (
                <li key={booking.id}>
                  <BookingItem
                    booking={booking}
                    actions={
                      <div className="flex w-full flex-col items-end gap-3 sm:w-auto">
                        {notices[booking.id] && (
                          <Alert tone={notices[booking.id]?.tone}>
                            {notices[booking.id]?.text}
                          </Alert>
                        )}
                        {state === 'open' ? (
                          <CancelBookingControl
                            booking={booking}
                            onCancelled={handleCancelled}
                            onRefused={(text) => noteOn(booking.id, { tone: 'error', text })}
                          />
                        ) : state === 'started' ? (
                          <p>The event has started, so this booking can no longer be cancelled.</p>
                        ) : null}
                      </div>
                    }
                  />
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
