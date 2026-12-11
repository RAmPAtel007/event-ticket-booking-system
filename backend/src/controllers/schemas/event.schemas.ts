import { z } from 'zod';
import { EVENT_CATEGORIES } from '../../domain/value-objects/event-category';

const isoDateTime = z.iso.datetime({ offset: true }).transform((value) => new Date(value));

/** A query-string value where an empty or whitespace-only value means "not given". */
function optionalQueryParam<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    schema.optional(),
  );
}

/**
 * Shape of the request body. Zod checks types and basic ranges; the Event entity
 * still enforces the domain rules (code format, text lengths) on its own.
 */
export const createEventSchema = z.strictObject({
  code: z.string(),
  name: z.string(),
  venue: z.string(),
  category: z.enum(EVENT_CATEGORIES),
  startsAt: isoDateTime,
  priceCents: z.number().int().min(0).max(100_000_000),
  seatsAvailable: z.number().int().min(0).max(1_000_000),
});

/**
 * Body of PUT /api/events/:id: every editable detail, required because PUT replaces them.
 * seatsAvailable is deliberately absent, so sending it is rejected as an unknown field.
 */
export const updateEventSchema = createEventSchema.omit({ seatsAvailable: true });

/** Body of POST /api/events/:id/add-seats. */
export const addSeatsSchema = z.strictObject({
  seats: z.number().int().min(1).max(1_000_000),
});

/**
 * Query string of GET /api/events/search. Values arrive as strings, so numbers are
 * coerced. Unknown parameters are rejected so a misspelt filter is never silently ignored.
 */
export const searchEventsQuerySchema = z.strictObject({
  name: optionalQueryParam(z.string().trim().max(150)),
  venue: optionalQueryParam(z.string().trim().max(150)),
  category: optionalQueryParam(z.enum(EVENT_CATEGORIES)),
  startsFrom: optionalQueryParam(isoDateTime),
  startsTo: optionalQueryParam(isoDateTime),
  minPriceCents: optionalQueryParam(z.coerce.number().int().min(0)),
  maxPriceCents: optionalQueryParam(z.coerce.number().int().min(0)),
});
