import { useId, type ReactNode } from 'react';
import type { EventSummary } from '../../api/types';
import { formatEventDate, formatPrice, seatsLabel } from '../../lib/format';

const LOW_SEATS = 10;

function categoryLabel(category: string): string {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

/** One event in the dashboard. The booking controls are passed in as `actions`. */
export function EventCard({ event, actions }: { event: EventSummary; actions?: ReactNode }) {
  const headingId = useId();
  const soldOut = event.seatsAvailable === 0;
  const fewLeft = !soldOut && event.seatsAvailable <= LOW_SEATS;

  return (
    <article
      aria-labelledby={headingId}
      className="flex w-full flex-col rounded-3xl border border-line bg-white p-6 transition-shadow hover:shadow-lg hover:shadow-brand/5"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full bg-mint px-3 py-1 text-xs font-medium text-brand">
          {categoryLabel(event.category)}
        </span>
        <span className="text-xs tracking-wide text-muted">{event.code}</span>
      </div>

      <h2 id={headingId} className="mt-4 text-2xl leading-snug">
        {event.name}
      </h2>
      <p className="mt-1 text-muted">{event.venue}</p>
      <p className="mt-3 text-sm font-medium text-ink">
        <time dateTime={event.startsAt}>{formatEventDate(event.startsAt)}</time>
      </p>

      {/* Pushes price and booking to the bottom, so they line up across a row of cards. */}
      <div className="flex-1" />
      <div className="mt-6 flex items-end justify-between gap-3 border-t border-line pt-4">
        <p className="font-display text-2xl font-semibold text-ink">
          {formatPrice(event.priceCents)}
        </p>
        <p
          className={`text-sm font-medium ${
            soldOut ? 'text-danger' : fewLeft ? 'text-[#8a5a00]' : 'text-muted'
          }`}
        >
          {seatsLabel(event.seatsAvailable)}
        </p>
      </div>

      <div className="mt-4">{actions}</div>
    </article>
  );
}
