import { useId, type ReactNode } from 'react';
import type { MyBooking } from '../../api/types';
import { formatEventDate, formatPrice } from '../../lib/format';

function StatusBadge({ status }: { status: MyBooking['status'] }) {
  return status === 'confirmed' ? (
    <span className="rounded-full bg-mint px-3 py-1 text-xs font-medium text-brand">Confirmed</span>
  ) : (
    <span className="rounded-full bg-sand px-3 py-1 text-xs font-medium text-muted">Cancelled</span>
  );
}

/** One of the user's bookings. What the user can do with it is passed in as `actions`. */
export function BookingItem({ booking, actions }: { booking: MyBooking; actions?: ReactNode }) {
  const headingId = useId();
  const tickets = `${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'}`;
  const isCancelled = booking.status === 'cancelled';

  return (
    <article
      aria-labelledby={headingId}
      className={`rounded-3xl border border-line p-6 ${isCancelled ? 'bg-sand/60' : 'bg-white'}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <StatusBadge status={booking.status} />
            <span className="text-xs tracking-wide text-muted">{booking.event.code}</span>
          </div>
          <h2 id={headingId} className={`mt-3 text-2xl ${isCancelled ? 'text-muted' : ''}`}>
            {booking.event.name}
          </h2>
          <p className="mt-1 text-muted">{booking.event.venue}</p>
          <p className="mt-2 text-sm font-medium">
            <time dateTime={booking.event.startsAt}>{formatEventDate(booking.event.startsAt)}</time>
          </p>
        </div>

        <div className="text-right">
          <p className="text-sm text-muted">
            {tickets} × {formatPrice(booking.unitPriceCents)}
          </p>
          <p className="mt-1 text-sm text-muted">Total</p>
          <p className="font-display text-2xl font-semibold">
            {formatPrice(booking.totalPriceCents)}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm text-muted">
        <p>
          Booked <time dateTime={booking.bookedAt}>{formatEventDate(booking.bookedAt)}</time>
          {booking.cancelledAt && (
            <>
              {' · '}Cancelled{' '}
              <time dateTime={booking.cancelledAt}>{formatEventDate(booking.cancelledAt)}</time>
            </>
          )}
        </p>
        {actions}
      </div>
    </article>
  );
}
