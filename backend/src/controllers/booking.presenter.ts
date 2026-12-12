import type { Booking } from '../domain/entities/booking';
import type { MyBooking } from '../services/booking.service';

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

/** A booking in the owner's list: the booking, a summary of its event, and canCancel. */
export function toMyBookingResponse({ booking, event, canCancel }: MyBooking) {
  return {
    ...toBookingResponse(booking),
    canCancel,
    event: {
      id: event.id,
      code: event.code.value,
      name: event.name,
      venue: event.venue,
      startsAt: event.startsAt.toISOString(),
    },
  };
}
