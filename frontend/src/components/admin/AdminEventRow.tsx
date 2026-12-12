import { useId, type ReactNode } from 'react';
import type { EventSummary } from '../../api/types';
import { formatEventDate, formatPrice, seatsLabel } from '../../lib/format';

/** One event in the admin list, with its management actions. */
export function AdminEventRow({ event, actions }: { event: EventSummary; actions: ReactNode }) {
  const headingId = useId();
  return (
    <article
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-3xl border border-line bg-white p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs tracking-wide text-muted">
            {event.code} · {event.category}
          </p>
          <h2 id={headingId} className="mt-1 text-xl">
            {event.name}
          </h2>
          <p className="text-sm text-muted">
            {event.venue} · <time dateTime={event.startsAt}>{formatEventDate(event.startsAt)}</time>
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-xl font-semibold">{formatPrice(event.priceCents)}</p>
          <p className="text-sm text-muted">{seatsLabel(event.seatsAvailable)}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-start gap-3 border-t border-line pt-4">{actions}</div>
    </article>
  );
}
