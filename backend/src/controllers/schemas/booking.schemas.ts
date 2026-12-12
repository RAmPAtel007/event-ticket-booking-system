import { z } from 'zod';

/**
 * Body of POST /api/events/:id/book. Strict, so a client cannot name a different owner or
 * set its own price: the owner comes from the token and the price from the event.
 */
export const bookTicketsSchema = z.strictObject({
  tickets: z.number().int().min(1).max(1_000_000),
});
