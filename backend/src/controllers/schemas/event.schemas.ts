import { z } from 'zod';
import { EVENT_CATEGORIES } from '../../domain/value-objects/event-category';

/**
 * Shape of the request body. Zod checks types and basic ranges; the Event entity
 * still enforces the domain rules (code format, text lengths) on its own.
 */
export const createEventSchema = z.strictObject({
  code: z.string(),
  name: z.string(),
  venue: z.string(),
  category: z.enum(EVENT_CATEGORIES),
  startsAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  priceCents: z.number().int().min(0).max(100_000_000),
  seatsAvailable: z.number().int().min(0).max(1_000_000),
});
