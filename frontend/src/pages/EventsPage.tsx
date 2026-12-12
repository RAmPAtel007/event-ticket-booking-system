import { EventCard } from '../components/events/EventCard';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { useEvents } from '../hooks/useEvents';

/** The dashboard: every upcoming event, soonest first. */
export function EventsPage() {
  const { events, isLoading, error, reload } = useEvents(undefined);

  return (
    <section>
      <h1 className="text-4xl">Upcoming events</h1>
      <p className="mt-2 text-muted">Find an event and book your seats.</p>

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
        ) : events && events.length === 0 ? (
          <p className="rounded-3xl bg-sand p-10 text-center text-muted">No upcoming events yet.</p>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events?.map((event) => (
              <li key={event.id} className="flex">
                <EventCard
                  event={event}
                  actions={
                    event.seatsAvailable === 0 ? (
                      <Button disabled className="w-full">
                        Sold out
                      </Button>
                    ) : null
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
