import type { Booking } from '../domain/entities/booking';

/** The public view of a booking. The owner is implied: users only ever see their own. */
export function toBookingResponse(booking: Booking) {
  return {
    id: booking.id,
    eventId: booking.eventId,
    tickets: booking.tickets,
    unitPriceCents: booking.unitPriceCents,
    totalPriceCents: booking.totalPriceCents,
    status: booking.status,
    bookedAt: booking.bookedAt.toISOString(),
    cancelledAt: booking.cancelledAt?.toISOString() ?? null,
  };
}
