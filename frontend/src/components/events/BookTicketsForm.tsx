import { type FormEvent, useState } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '../../api/error-message';
import { ApiError } from '../../api/http-client';
import type { Booking, EventSummary } from '../../api/types';
import { useApi } from '../../api/useApi';
import { useNow } from '../../hooks/useNow';
import { formatPrice } from '../../lib/format';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { TextField } from '../ui/TextField';

/** Server refusals that mean our copy of the event is out of date. */
const STALE_EVENT_CODES = new Set([
  'INSUFFICIENT_SEATS',
  'EVENT_ALREADY_STARTED',
  'EVENT_NOT_FOUND',
]);

/** The ticket count, or an explanation of why it cannot be booked. Mirrors the API's rules. */
function checkTickets(text: string, seatsAvailable: number): { tickets?: number; error?: string } {
  if (!/^\d+$/.test(text.trim()) || Number(text) < 1) {
    return { error: 'Enter a whole number of tickets, at least 1.' };
  }
  const tickets = Number(text);
  if (tickets > seatsAvailable) {
    return { error: `Only ${seatsAvailable} ${seatsAvailable === 1 ? 'seat' : 'seats'} left.` };
  }
  return { tickets };
}

function confirmationFor(booking: Booking, event: EventSummary): string {
  const tickets = `${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'}`;
  return `Booked ${tickets} for ${event.name}. Total ${formatPrice(booking.totalPriceCents)}.`;
}

/** The success message, with the way to see and manage the booking. */
function BookingConfirmation({ text }: { text: string }) {
  return (
    <Alert tone="success">
      {text}{' '}
      <Link to="/bookings" className="font-medium underline underline-offset-4">
        View my bookings
      </Link>
    </Alert>
  );
}

interface BookTicketsFormProps {
  event: EventSummary;
  /** Seats changed: the page reloads the events. */
  onBooked(booking: Booking): void;
  /** The server says the event changed (seats taken, started, removed): reload it. */
  onEventChanged(): void;
}

export function BookTicketsForm({ event, onBooked, onEventChanged }: BookTicketsFormProps) {
  const { eventsApi } = useApi();
  const [quantity, setQuantity] = useState('1');
  const [fieldError, setFieldError] = useState<string>();
  const [serverError, setServerError] = useState<string>();
  const [confirmation, setConfirmation] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const now = useNow();

  // `now` ticks while the page is open, so booking closes by itself when the event starts.
  const closedReason =
    event.seatsAvailable === 0
      ? 'Sold out'
      : new Date(event.startsAt).getTime() <= now
        ? 'Booking closed'
        : undefined;
  if (closedReason) {
    return (
      <div className="flex flex-col gap-3">
        {/* Still shown if this user's own booking just took the last seats. */}
        {confirmation && <BookingConfirmation text={confirmation} />}
        <Button disabled className="w-full">
          {closedReason}
        </Button>
      </div>
    );
  }

  const preview = checkTickets(quantity, event.seatsAvailable);

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const { tickets, error } = checkTickets(quantity, event.seatsAvailable);
    setFieldError(error);
    setServerError(undefined);
    setConfirmation(undefined);
    if (tickets === undefined) return;

    setIsSubmitting(true);
    try {
      const booking = await eventsApi.book(event.id, tickets);
      setQuantity('1');
      setConfirmation(confirmationFor(booking, event));
      onBooked(booking);
    } catch (failure) {
      setServerError(errorMessage(failure));
      if (failure instanceof ApiError && STALE_EVENT_CODES.has(failure.code)) onEventChanged();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
      {serverError && <Alert>{serverError}</Alert>}
      {confirmation && <BookingConfirmation text={confirmation} />}
      <TextField
        label="Tickets"
        type="number"
        inputMode="numeric"
        min={1}
        max={event.seatsAvailable}
        value={quantity}
        onChange={(change) => {
          setQuantity(change.target.value);
          setFieldError(undefined);
        }}
        error={fieldError}
        // The running total sits under the field, where the error would also appear.
        hint={
          preview.tickets !== undefined && !fieldError
            ? `Total ${formatPrice(preview.tickets * event.priceCents)}`
            : undefined
        }
      />
      <Button type="submit" isLoading={isSubmitting} loadingText="Booking…" className="w-full">
        Book
      </Button>
    </form>
  );
}
