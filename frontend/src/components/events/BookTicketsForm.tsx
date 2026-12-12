import { type FormEvent, useState } from 'react';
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

interface BookTicketsFormProps {
  event: EventSummary;
  onBooked(booking: Booking, event: EventSummary): void;
  /** The server says the event changed (seats taken, started, removed): reload it. */
  onEventChanged(): void;
}

export function BookTicketsForm({ event, onBooked, onEventChanged }: BookTicketsFormProps) {
  const { eventsApi } = useApi();
  const [quantity, setQuantity] = useState('1');
  const [fieldError, setFieldError] = useState<string>();
  const [serverError, setServerError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const now = useNow();

  if (event.seatsAvailable === 0) {
    return (
      <Button disabled className="w-full">
        Sold out
      </Button>
    );
  }
  // `now` ticks while the page is open, so booking closes by itself when the event starts.
  if (new Date(event.startsAt).getTime() <= now) {
    return (
      <Button disabled className="w-full">
        Booking closed
      </Button>
    );
  }

  const preview = checkTickets(quantity, event.seatsAvailable);

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const { tickets, error } = checkTickets(quantity, event.seatsAvailable);
    setFieldError(error);
    setServerError(undefined);
    if (tickets === undefined) return;

    setIsSubmitting(true);
    try {
      const booking = await eventsApi.book(event.id, tickets);
      setQuantity('1');
      onBooked(booking, event);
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
      <div className="flex items-end gap-3">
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
          className="w-24"
        />
        <p className="mb-3 text-sm text-muted" aria-live="polite">
          {preview.tickets !== undefined
            ? `Total ${formatPrice(preview.tickets * event.priceCents)}`
            : ''}
        </p>
      </div>
      <Button type="submit" isLoading={isSubmitting} loadingText="Booking…" className="w-full">
        Book
      </Button>
    </form>
  );
}
