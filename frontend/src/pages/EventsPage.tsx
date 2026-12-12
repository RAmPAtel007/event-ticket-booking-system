import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { Booking, EventSummary } from '../api/types';
import { BookTicketsForm } from '../components/events/BookTicketsForm';
import { EventCard } from '../components/events/EventCard';
import { EventSearchForm } from '../components/events/EventSearchForm';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { useEvents } from '../hooks/useEvents';
import {
  type FilterForm,
  filterFormFromParams,
  paramsFromFilterForm,
  toEventFilters,
  validateFilterForm,
} from '../lib/event-filters';
import { formatPrice } from '../lib/format';

function matchSummary(count: number): string {
  if (count === 0) return 'No events match your search.';
  return `${count} ${count === 1 ? 'event matches' : 'events match'} your search.`;
}

/**
 * The dashboard: upcoming events, soonest first, with search. The filters live in the URL,
 * so a search can be bookmarked or shared and the back button works.
 */
export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const form = useMemo(() => filterFormFromParams(searchParams), [searchParams]);
  const filters = useMemo(
    () => (Object.keys(validateFilterForm(form)).length > 0 ? undefined : toEventFilters(form)),
    [form],
  );
  const isSearching = filters !== undefined;
  const { events, isLoading, error, reload } = useEvents(filters);
  const [confirmation, setConfirmation] = useState<string>();

  function handleBooked(booking: Booking, event: EventSummary) {
    const tickets = `${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'}`;
    setConfirmation(
      `Booked ${tickets} for ${event.name}. Total ${formatPrice(booking.totalPriceCents)}.`,
    );
    reload(); // Seat counts changed.
  }

  const search = (next: FilterForm) => setSearchParams(paramsFromFilterForm(next));
  const clear = () => setSearchParams(new URLSearchParams());

  return (
    <section>
      <h1 className="text-4xl">Upcoming events</h1>
      <p className="mt-2 text-muted">Find an event and book your seats.</p>

      {confirmation && (
        <div className="mt-6">
          <Alert tone="success">{confirmation}</Alert>
        </div>
      )}

      <div className="mt-8">
        <EventSearchForm
          // A new URL (e.g. the back button) resets the form to match it.
          key={searchParams.toString()}
          initial={form}
          onSearch={search}
          onClear={clear}
          canClear={searchParams.size > 0}
        />
      </div>

      <div className="mt-8">
        {error ? (
          <div className="flex flex-col items-start gap-4">
            <Alert>{error}</Alert>
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          </div>
        ) : isLoading && !events ? (
          <p role="status" className="text-muted">
            Loading events…
          </p>
        ) : (
          <>
            <p aria-live="polite" className="mb-4 text-sm text-muted">
              {isSearching && events && !isLoading ? matchSummary(events.length) : ''}
            </p>
            {events && events.length === 0 && !isSearching ? (
              <p className="rounded-3xl bg-sand p-10 text-center text-muted">
                No upcoming events yet.
              </p>
            ) : (
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {events?.map((event) => (
                  <li key={event.id} className="flex">
                    <EventCard
                      event={event}
                      actions={
                        <BookTicketsForm
                          event={event}
                          onBooked={handleBooked}
                          onEventChanged={reload}
                        />
                      }
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </section>
  );
}
